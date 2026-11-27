/**
 * The data of the pages, for the admin/editor.
 *
 * Pages are entries of content type `page` (`entry.type='page'`, body in `data.body`).
 */

import { and, asc, count, desc, eq, isNull, like, type SQL } from "drizzle-orm";
import { entry, entryRevision } from "../../../db/app-schema";
import { database } from "../../../db/client";
import { parseId } from "../../../lib/parse";
import { slugify as slugifyValue } from "../../../lib/slug";
import { getAssignedTermIds, setAssignedTermIds } from "../taxonomy/backend";
import { pruneEntryRevisions } from "../entries/backend";
import type { AppEnv } from "../../../types";

const PAGE_TYPE = "page";

/** One page of the CMS (compat shape). */
export interface PageRow {
  id: number;
  slug: string;
  title: string;
  published: boolean;
  createdAt: Date;
  modifiedAt: Date;
  content: string;
  thumbnailId: string | null;
  authorId: string | null;
  parentId: number | null;
  weight: number;
  excerpt: string;
  metaDescription: string;
  noindex: boolean;
  publishAt: Date | null;
  ogImageId: string | null;
  termIds?: number[];
  depth?: number;
}

export interface PageActor {
  id: string;
  isAdmin: boolean;
}

export interface PageInput {
  title: string;
  slug: string;
  content: string;
  published: boolean;
  thumbnailId?: string | null;
  parentId?: number | null;
  weight?: number;
  excerpt?: string;
  metaDescription?: string;
  noindex?: boolean;
  publishAt?: Date | null;
  ogImageId?: string | null;
  termIds?: number[];
  createdAt?: Date;
  modifiedAt?: Date;
}

export type SaveResult =
  | { ok: true; page: PageRow }
  | { ok: false; reason: "slug-taken" | "invalid-parent" | "cycle" };

export function pageId(value: string | undefined): number | null {
  return parseId(value);
}

export function readPageDate(value: unknown): Date | undefined {
  if (value == null || value === "") return undefined;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value;
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function parseData(data: unknown): Record<string, unknown> {
  if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {}
  }
  return {};
}

function toPageRow(row: typeof entry.$inferSelect): PageRow {
  const data = parseData(row.data);
  const content = typeof data.body === "string" ? data.body : "";
  const publishAt = (row as any).publishAt;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    published: row.published,
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    content,
    thumbnailId: row.thumbnailId ?? null,
    authorId: row.authorId ?? null,
    parentId: row.parentId ?? null,
    weight: Number(row.weight ?? 0),
    excerpt: String((row as any).excerpt ?? ""),
    metaDescription: String((row as any).metaDescription ?? ""),
    noindex: Boolean((row as any).noindex),
    publishAt: publishAt instanceof Date ? publishAt : (publishAt ? new Date(publishAt) : null),
    ogImageId: (row as any).ogImageId == null ? null : String((row as any).ogImageId),
  };
}

function scope(actor?: PageActor): SQL | undefined {
  if (!actor || actor.isAdmin) return undefined;
  return eq(entry.authorId, actor.id);
}

function whereId(id: number, actor?: PageActor): SQL {
  const base = and(eq(entry.type, PAGE_TYPE), eq(entry.id, id))!;
  const s = scope(actor);
  return s ? and(base, s)! : base;
}

async function withTermIds(env: AppEnv["Bindings"], rows: PageRow[]): Promise<PageRow[]> {
  return Promise.all(rows.map(async (row) => ({ ...row, termIds: await getAssignedTermIds(env, PAGE_TYPE, String(row.id)) })));
}

function normalizeParentId(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "" || value === 0 || value === "0") return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizeWeight(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

async function wouldCreateCycle(env: AppEnv["Bindings"], id: number | null, parentId: number | null): Promise<boolean> {
  if (parentId == null) return false;
  if (id != null && parentId === id) return true;
  const db = database(env);
  let current: number | null = parentId;
  const seen = new Set<number>();
  while (current != null) {
    if (id != null && current === id) return true;
    if (seen.has(current)) return true;
    seen.add(current);
    const row = (await db.select({ id: entry.id, parentId: entry.parentId, type: entry.type }).from(entry).where(eq(entry.id, current)).limit(1))[0] as any;
    if (!row || row.type !== PAGE_TYPE) return true;
    current = row.parentId == null ? null : Number(row.parentId);
  }
  return false;
}

async function validateParent(env: AppEnv["Bindings"], id: number | null, parentId: number | null): Promise<SaveResult | null> {
  if (parentId == null) return null;
  const db = database(env);
  const parent = (await db.select({ id: entry.id, type: entry.type }).from(entry).where(eq(entry.id, parentId)).limit(1))[0] ?? null;
  if (!parent || parent.type !== PAGE_TYPE) return { ok: false, reason: "invalid-parent" };
  if (await wouldCreateCycle(env, id, parentId)) return { ok: false, reason: "cycle" };
  return null;
}

export async function listPages(env: AppEnv["Bindings"], actor?: PageActor): Promise<PageRow[]> {
  const filters = [eq(entry.type, PAGE_TYPE), scope(actor)].filter(Boolean) as SQL[];
  const rows = await database(env).select().from(entry).where(and(...filters)).orderBy(asc(entry.weight), asc(entry.title));
  return withTermIds(env, rows.map(toPageRow));
}

export interface PageListQuery {
  filters?: SQL[];
  sortField?: "title" | "slug" | "createdAt" | "modifiedAt" | "weight" | "id";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryPages(
  env: AppEnv["Bindings"],
  actor: PageActor | undefined,
  query: PageListQuery,
): Promise<{ rows: PageRow[]; total: number }> {
  const db = database(env);
  const filters = [eq(entry.type, PAGE_TYPE), ...(query.filters ?? [])];
  const s = scope(actor);
  if (s) filters.push(s);
  const where = and(...filters);
  const sortCol =
    query.sortField === "title" ? entry.title :
    query.sortField === "slug" ? entry.slug :
    query.sortField === "createdAt" ? entry.createdAt :
    query.sortField === "weight" ? entry.weight :
    query.sortField === "id" ? entry.id :
    entry.modifiedAt;
  const orderBy = query.sortOrder === "ASC" ? asc(sortCol) : desc(sortCol);
  const [rows, totalRows] = await Promise.all([
    db.select().from(entry).where(where).orderBy(orderBy).limit(query.limit).offset(query.offset),
    db.select({ value: count() }).from(entry).where(where),
  ]);
  return { rows: await withTermIds(env, rows.map(toPageRow)), total: Number(totalRows[0]?.value ?? 0) };
}

export async function findPage(env: AppEnv["Bindings"], id: number, actor?: PageActor): Promise<PageRow | null> {
  const db = database(env);
  const row = (await db.select().from(entry).where(whereId(id, actor)).limit(1))[0] ?? null;
  if (!row) return null;
  const p = toPageRow(row);
  return { ...p, termIds: await getAssignedTermIds(env, PAGE_TYPE, String(p.id)) };
}

export async function findPageBySlug(env: AppEnv["Bindings"], slug: string): Promise<PageRow | null> {
  const db = database(env);
  const row = (await db.select().from(entry).where(and(eq(entry.type, PAGE_TYPE), eq(entry.slug, slug))).limit(1))[0] ?? null;
  if (!row) return null;
  const p = toPageRow(row);
  return { ...p, termIds: await getAssignedTermIds(env, PAGE_TYPE, String(p.id)) };
}

export async function createPage(env: AppEnv["Bindings"], input: PageInput, authorId?: string): Promise<SaveResult> {
  const db = database(env);
  const now = new Date();
  const parentId = normalizeParentId(input.parentId) ?? null;
  const parentError = await validateParent(env, null, parentId);
  if (parentError) return parentError;
  try {
    const created = await db
      .insert(entry)
      .values({
        type: PAGE_TYPE,
        title: input.title,
        slug: input.slug,
        published: input.published,
        thumbnailId: input.thumbnailId ?? null,
        parentId,
        weight: normalizeWeight(input.weight) ?? 0,
        excerpt: String(input.excerpt ?? ""),
        metaDescription: String(input.metaDescription ?? ""),
        noindex: input.noindex === true,
        publishAt: input.publishAt ?? null,
        ogImageId: input.ogImageId ?? null,
        createdAt: input.createdAt ?? now,
        modifiedAt: input.modifiedAt ?? now,
        authorId: authorId ?? null,
        data: JSON.stringify({ body: input.content ?? "" }),
      } as any)
      .returning();
    const row = created[0];
    if (!row) return { ok: false, reason: "slug-taken" };
    if (Array.isArray(input.termIds)) await setAssignedTermIds(env, PAGE_TYPE, String(row.id), input.termIds);
    const p = toPageRow(row);
    const withTerms = { ...p, termIds: await getAssignedTermIds(env, PAGE_TYPE, String(row.id)) };
    try {
      await database(env).insert(entryRevision).values({
        entryType: PAGE_TYPE,
        entryId: row.id,
        snapshot: JSON.stringify({ ...withTerms, type: PAGE_TYPE, data: parseData(row.data) }),
        authorId: authorId ?? null,
      } as any);
      await pruneEntryRevisions(env, PAGE_TYPE, row.id);
    } catch {}
    return { ok: true, page: withTerms };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function updatePage(env: AppEnv["Bindings"], id: number, input: PageInput, actor?: PageActor): Promise<SaveResult> {
  const db = database(env);
  const existing = (await db.select().from(entry).where(whereId(id, actor)).limit(1))[0] ?? null;
  if (!existing) return { ok: false, reason: "slug-taken" };
  const parentIdNorm = normalizeParentId(input.parentId);
  const resolvedParentId = parentIdNorm === undefined ? (existing.parentId ?? null) : parentIdNorm;
  const parentError = await validateParent(env, id, resolvedParentId);
  if (parentError) return parentError;
  const weight = normalizeWeight(input.weight);
  try {
    const updated = await db
      .update(entry)
      .set({
        title: input.title,
        slug: input.slug,
        published: input.published,
        thumbnailId: input.thumbnailId ?? null,
        parentId: resolvedParentId,
        ...(weight !== undefined ? { weight } : {}),
        ...(input.excerpt !== undefined ? { excerpt: String(input.excerpt ?? "") } : {}),
        ...(input.metaDescription !== undefined ? { metaDescription: String(input.metaDescription ?? "") } : {}),
        ...(input.noindex !== undefined ? { noindex: input.noindex === true } : {}),
        ...("publishAt" in input ? { publishAt: input.publishAt ?? null } : {}),
        ...("ogImageId" in input ? { ogImageId: input.ogImageId ?? null } : {}),
        ...(input.createdAt ? { createdAt: input.createdAt } : {}),
        modifiedAt: input.modifiedAt ?? new Date(),
        data: JSON.stringify({ body: input.content ?? "" }),
      } as any)
      .where(whereId(id, actor))
      .returning();
    const row = updated[0];
    if (!row) return { ok: false, reason: "slug-taken" };
    if (Array.isArray(input.termIds)) await setAssignedTermIds(env, PAGE_TYPE, String(id), input.termIds);
    const p = toPageRow(row);
    const withTerms = { ...p, termIds: await getAssignedTermIds(env, PAGE_TYPE, String(id)) };
    try {
      await database(env).insert(entryRevision).values({
        entryType: PAGE_TYPE,
        entryId: row.id,
        snapshot: JSON.stringify({ ...withTerms, type: PAGE_TYPE, data: parseData(row.data) }),
        authorId: actor?.id ?? null,
      } as any);
      await pruneEntryRevisions(env, PAGE_TYPE, row.id);
    } catch {}
    return { ok: true, page: withTerms };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function deletePage(env: AppEnv["Bindings"], id: number, actor?: PageActor): Promise<boolean> {
  const db = database(env);
  const existing = (await db.select({ parentId: entry.parentId }).from(entry).where(whereId(id, actor)).limit(1))[0] ?? null;
  if (!existing) return false;
  await db.update(entry).set({ parentId: existing.parentId ?? null }).where(and(eq(entry.type, PAGE_TYPE), eq(entry.parentId, id)));
  const deleted = await db.delete(entry).where(whereId(id, actor)).returning();
  if (deleted.length > 0) {
    await setAssignedTermIds(env, PAGE_TYPE, String(id), []);
  }
  return deleted.length > 0;
}

export async function listPagesForTree(env: AppEnv["Bindings"], actor?: PageActor): Promise<PageRow[]> {
  const db = database(env);
  const filters = [eq(entry.type, PAGE_TYPE), scope(actor)].filter(Boolean) as SQL[];
  const rows = await db.select().from(entry).where(and(...filters)).orderBy(asc(entry.weight), asc(entry.title));
  return rows.map(toPageRow);
}

export function slugify(title: string, fallback = "page"): string {
  return slugifyValue(title, fallback);
}
