/**
 * Generic content entries backend (all content types).
 */

import { and, asc, count, desc, eq, inArray, isNull, like, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { contentType, entry, entryRevision } from "../../../db/app-schema";
import { database } from "../../../db/client";
import { parseId } from "../../../lib/parse";
import { slugify as slugifyValue } from "../../../lib/slug";
import { getAssignedTermIds, setAssignedTermIds } from "../taxonomy/backend";
import type { AppEnv } from "../../../types";

export interface EntryRow {
  id: number;
  type: string;
  slug: string;
  title: string;
  published: boolean;
  createdAt: Date;
  modifiedAt: Date;
  authorId: string | null;
  thumbnailId: string | null;
  parentId: number | null;
  weight: number;
  excerpt: string;
  metaDescription: string;
  noindex: boolean;
  publishAt: Date | null;
  ogImageId: string | null;
  data: Record<string, unknown>;
  content: string; // compat: body
  termIds?: number[];
  depth?: number;
  path?: string;
}

export interface EntryActor {
  id: string;
  isAdmin: boolean;
}

export interface EntryInput {
  type: string;
  title: string;
  slug: string;
  content?: string;
  data?: Record<string, unknown>;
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
  | { ok: true; entry: EntryRow }
  | { ok: false; reason: "slug-taken" | "invalid-parent" | "cycle" };

export function entryId(value: string | undefined): number | null {
  return parseId(value);
}

export function readEntryDate(value: unknown): Date | undefined {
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

function toEntryRow(row: typeof entry.$inferSelect): EntryRow {
  const data = parseData(row.data);
  const content = typeof data.body === "string" ? data.body : "";
  const publishAt = (row as any).publishAt;
  return {
    id: row.id,
    type: row.type,
    slug: row.slug,
    title: row.title,
    published: row.published,
    createdAt: row.createdAt,
    modifiedAt: row.modifiedAt,
    authorId: row.authorId ?? null,
    thumbnailId: row.thumbnailId ?? null,
    parentId: row.parentId ?? null,
    weight: Number(row.weight ?? 0),
    excerpt: String((row as any).excerpt ?? ""),
    metaDescription: String((row as any).metaDescription ?? ""),
    noindex: Boolean((row as any).noindex),
    publishAt: publishAt instanceof Date ? publishAt : (publishAt ? new Date(publishAt) : null),
    ogImageId: (row as any).ogImageId == null ? null : String((row as any).ogImageId),
    data,
    content,
  };
}

/** True when the entry is publicly visible now. */
export function isPublicEntry(row: Pick<EntryRow, "published" | "publishAt">, now = new Date()): boolean {
  if (!row.published) return false;
  if (!row.publishAt) return true;
  const at = row.publishAt instanceof Date ? row.publishAt : new Date(row.publishAt as any);
  return !Number.isNaN(at.getTime()) && at.getTime() <= now.getTime();
}

/** SQL condition for publicly visible entries. */
export function publicEntryCondition(now = new Date()): SQL {
  return and(eq(entry.published, true), or(isNull((entry as any).publishAt), lte((entry as any).publishAt, now)))!;
}

function scope(actor?: EntryActor): SQL | undefined {
  if (!actor || actor.isAdmin) return undefined;
  return eq(entry.authorId, actor.id);
}

function whereId(type: string, id: number, actor?: EntryActor): SQL {
  const base = and(eq(entry.type, type), eq(entry.id, id))!;
  const s = scope(actor);
  return s ? and(base, s)! : base;
}

async function withTermIds(env: AppEnv["Bindings"], rows: EntryRow[]): Promise<EntryRow[]> {
  return Promise.all(rows.map(async (row) => ({ ...row, termIds: await getAssignedTermIds(env, row.type, String(row.id)) })));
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

async function wouldCreateCycle(
  env: AppEnv["Bindings"],
  type: string,
  id: number | null,
  parentId: number | null,
): Promise<boolean> {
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
    if (!row || row.type !== type) return true;
    current = row.parentId == null ? null : Number(row.parentId);
  }
  return false;
}

async function validateParent(
  env: AppEnv["Bindings"],
  type: string,
  id: number | null,
  parentId: number | null,
): Promise<SaveResult | null> {
  if (parentId == null) return null;
  const db = database(env);
  const parent = (await db.select({ id: entry.id, type: entry.type }).from(entry).where(eq(entry.id, parentId)).limit(1))[0] ?? null;
  if (!parent || parent.type !== type) return { ok: false, reason: "invalid-parent" };
  if (await wouldCreateCycle(env, type, id, parentId)) return { ok: false, reason: "cycle" };
  return null;
}

export interface EntryListQuery {
  type: string;
  filters?: SQL[];
  sortField?: "title" | "slug" | "createdAt" | "modifiedAt" | "weight" | "id";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryEntries(
  env: AppEnv["Bindings"],
  actor: EntryActor | undefined,
  query: EntryListQuery,
): Promise<{ rows: EntryRow[]; total: number }> {
  const db = database(env);
  const filters = [eq(entry.type, query.type), ...(query.filters ?? [])];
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
  return { rows: await withTermIds(env, rows.map(toEntryRow)), total: Number(totalRows[0]?.value ?? 0) };
}

export async function findEntry(
  env: AppEnv["Bindings"],
  type: string,
  id: number,
  actor?: EntryActor,
): Promise<EntryRow | null> {
  const db = database(env);
  const row = (await db.select().from(entry).where(whereId(type, id, actor)).limit(1))[0] ?? null;
  if (!row) return null;
  const e = toEntryRow(row);
  return { ...e, termIds: await getAssignedTermIds(env, type, String(e.id)) };
}

export async function findEntryBySlug(
  env: AppEnv["Bindings"],
  type: string,
  slug: string,
): Promise<EntryRow | null> {
  const db = database(env);
  const row = (await db.select().from(entry).where(and(eq(entry.type, type), eq(entry.slug, slug))).limit(1))[0] ?? null;
  if (!row) return null;
  const e = toEntryRow(row);
  return { ...e, termIds: await getAssignedTermIds(env, type, String(e.id)) };
}

function revisionSnapshot(row: EntryRow) {
  return JSON.stringify({
    title: row.title,
    slug: row.slug,
    published: row.published,
    thumbnailId: row.thumbnailId,
    parentId: row.parentId,
    weight: row.weight,
    excerpt: row.excerpt,
    metaDescription: row.metaDescription,
    noindex: row.noindex,
    publishAt: row.publishAt instanceof Date ? row.publishAt.toISOString() : (row.publishAt ?? null),
    ogImageId: row.ogImageId,
    data: row.data,
    content: row.content,
    termIds: row.termIds ?? [],
  });
}

const REVISION_KEEP = 3;

export async function pruneEntryRevisions(env: AppEnv["Bindings"], entryType: string, entryId: number, keep = REVISION_KEEP): Promise<void> {
  const db = database(env);
  await db.run(
    sql`DELETE FROM ${entryRevision}
        WHERE ${entryRevision.entryType} = ${entryType}
          AND ${entryRevision.entryId} = ${entryId}
          AND ${entryRevision.id} NOT IN (
            SELECT id FROM ${entryRevision}
            WHERE ${entryRevision.entryType} = ${entryType}
              AND ${entryRevision.entryId} = ${entryId}
            ORDER BY ${entryRevision.createdAt} DESC, ${entryRevision.id} DESC
            LIMIT ${keep}
          )`,
  );
}

export async function saveRevision(env: AppEnv["Bindings"], row: EntryRow, authorId?: string | null): Promise<void> {
  try {
    const db = database(env);
    await db.insert(entryRevision).values({
      entryType: row.type,
      entryId: row.id,
      snapshot: revisionSnapshot(row),
      authorId: authorId ?? null,
    } as any);
    await pruneEntryRevisions(env, row.type, row.id);
  } catch {}
}

export async function createEntry(
  env: AppEnv["Bindings"],
  input: EntryInput,
  authorId?: string,
  revisionAuthorId?: string,
): Promise<SaveResult> {
  const db = database(env);
  const now = new Date();
  const parentId = normalizeParentId(input.parentId) ?? null;
  const parentError = await validateParent(env, input.type, null, parentId);
  if (parentError) return parentError;
  const data = { ...(input.data ?? {}), ...(input.content != null ? { body: input.content } : {}) };
  try {
    const created = await db
      .insert(entry)
      .values({
        type: input.type,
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
        data: JSON.stringify(data),
      } as any)
      .returning();
    const row = created[0];
    if (!row) return { ok: false, reason: "slug-taken" };
    if (Array.isArray(input.termIds)) await setAssignedTermIds(env, input.type, String(row.id), input.termIds);
    const e = toEntryRow(row);
    const withTerms = { ...e, termIds: await getAssignedTermIds(env, input.type, String(row.id)) };
    await saveRevision(env, withTerms, revisionAuthorId ?? authorId ?? null);
    return { ok: true, entry: withTerms };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function updateEntry(
  env: AppEnv["Bindings"],
  type: string,
  id: number,
  input: Omit<EntryInput, "type">,
  actor?: EntryActor,
): Promise<SaveResult> {
  const db = database(env);
  const existing = (await db.select().from(entry).where(whereId(type, id, actor)).limit(1))[0] ?? null;
  if (!existing) return { ok: false, reason: "slug-taken" };
  const parentId = normalizeParentId(input.parentId);
  const resolvedParentId = parentId === undefined ? (existing.parentId ?? null) : parentId;
  const parentError = await validateParent(env, type, id, resolvedParentId);
  if (parentError) return parentError;
  const data = { ...(input.data ?? {}), ...(input.content != null ? { body: input.content } : {}) };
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
        data: JSON.stringify(data),
      } as any)
      .where(whereId(type, id, actor))
      .returning();
    const row = updated[0];
    if (!row) return { ok: false, reason: "slug-taken" };
    if (Array.isArray(input.termIds)) await setAssignedTermIds(env, type, String(id), input.termIds);
    const e = toEntryRow(row);
    const withTerms = { ...e, termIds: await getAssignedTermIds(env, type, String(id)) };
    await saveRevision(env, withTerms, actor?.id ?? null);
    return { ok: true, entry: withTerms };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function deleteEntry(env: AppEnv["Bindings"], type: string, id: number, actor?: EntryActor): Promise<boolean> {
  const db = database(env);
  const existing = (await db.select({ parentId: entry.parentId }).from(entry).where(whereId(type, id, actor)).limit(1))[0] ?? null;
  if (!existing) return false;
  await db.update(entry).set({ parentId: existing.parentId ?? null }).where(and(eq(entry.type, type), eq(entry.parentId, id)));
  const deleted = await db.delete(entry).where(whereId(type, id, actor)).returning();
  if (deleted.length > 0) {
    await setAssignedTermIds(env, type, String(id), []);
  }
  return deleted.length > 0;
}

export interface EntryTreeNode extends EntryRow {
  children: EntryTreeNode[];
}

export async function listEntriesForTree(env: AppEnv["Bindings"], type: string, actor?: EntryActor): Promise<EntryRow[]> {
  const db = database(env);
  const filters = [eq(entry.type, type)];
  const s = scope(actor);
  if (s) filters.push(s);
  const rows = await db.select().from(entry).where(and(...filters)).orderBy(asc(entry.weight), asc(entry.title), asc(entry.id));
  return rows.map(toEntryRow);
}

export function buildEntryTree(rows: EntryRow[]): EntryTreeNode[] {
  const byId = new Map<number, EntryTreeNode>();
  for (const row of rows) byId.set(row.id, { ...row, children: [] });
  const roots: EntryTreeNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId != null && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortNodes = (nodes: EntryTreeNode[]) => {
    nodes.sort((a, b) => (a.weight - b.weight) || a.title.localeCompare(b.title) || a.id - b.id);
    for (const n of nodes) sortNodes(n.children);
  };
  sortNodes(roots);
  return roots;
}

export function flattenEntryTree(nodes: EntryTreeNode[], depth = 0): EntryRow[] {
  const out: EntryRow[] = [];
  for (const node of nodes) {
    const { children, ...rest } = node;
    out.push({ ...(rest as EntryRow), depth });
    out.push(...flattenEntryTree(children, depth + 1));
  }
  return out;
}

export async function getEntryAncestors(env: AppEnv["Bindings"], row: Pick<EntryRow, "id" | "type" | "parentId">): Promise<EntryRow[]> {
  const db = database(env);
  const ancestors: EntryRow[] = [];
  let current = row.parentId;
  const seen = new Set<number>([row.id]);
  while (current != null) {
    if (seen.has(current)) break;
    seen.add(current);
    const found = (await db.select().from(entry).where(and(eq(entry.type, row.type), eq(entry.id, current))).limit(1))[0] ?? null;
    if (!found) break;
    const e = toEntryRow(found);
    ancestors.push(e);
    current = e.parentId;
  }
  return ancestors.reverse();
}

export async function getEntryPath(env: AppEnv["Bindings"], row: Pick<EntryRow, "id" | "type" | "slug" | "parentId">): Promise<string> {
  const ancestors = await getEntryAncestors(env, row);
  const parts = [...ancestors.map((a) => a.slug), row.slug].filter(Boolean);
  return parts.join("/");
}

export async function resolveEntryByPath(
  env: AppEnv["Bindings"],
  type: string,
  segments: string[],
): Promise<EntryRow | null> {
  if (segments.length === 0) return null;
  const db = database(env);
  let parentId: number | null = null;
  let found: typeof entry.$inferSelect | null = null;
  for (const slug of segments) {
    const cond: SQL | undefined = parentId == null
      ? and(eq(entry.type, type), eq(entry.slug, slug), isNull(entry.parentId))
      : and(eq(entry.type, type), eq(entry.slug, slug), eq(entry.parentId, parentId));
    found = (await db.select().from(entry).where(cond!).limit(1))[0] ?? null;
    if (!found) return null;
    parentId = found.id;
  }
  if (!found) return null;
  return { ...toEntryRow(found), termIds: await getAssignedTermIds(env, type, String(found.id)) };
}

export async function collectDescendantIds(env: AppEnv["Bindings"], type: string, id: number): Promise<number[]> {
  const rows = await listEntriesForTree(env, type);
  const byParent = new Map<number | null, number[]>();
  for (const r of rows) {
    const key = r.parentId ?? null;
    const list = byParent.get(key) ?? [];
    list.push(r.id);
    byParent.set(key, list);
  }
  const out: number[] = [];
  const stack = [...(byParent.get(id) ?? [])];
  while (stack.length) {
    const cur = stack.shift()!;
    out.push(cur);
    stack.push(...(byParent.get(cur) ?? []));
  }
  return out;
}

export interface EntryRevisionRow {
  id: number;
  entryType: string;
  entryId: number;
  snapshot: Record<string, unknown>;
  authorId: string | null;
  createdAt: Date;
}

export async function listEntryRevisions(env: AppEnv["Bindings"], type: string, id: number): Promise<EntryRevisionRow[]> {
  const rows = await database(env)
    .select()
    .from(entryRevision)
    .where(and(eq(entryRevision.entryType, type), eq(entryRevision.entryId, id)))
    .orderBy(desc(entryRevision.createdAt))
    .limit(3);
  return rows.map((row) => {
    let snapshot: Record<string, unknown> = {};
    try { snapshot = JSON.parse(row.snapshot) as Record<string, unknown>; } catch {}
    return {
      id: row.id,
      entryType: row.entryType,
      entryId: row.entryId,
      snapshot,
      authorId: row.authorId ?? null,
      createdAt: row.createdAt,
    };
  });
}

export async function restoreEntryRevision(
  env: AppEnv["Bindings"],
  type: string,
  id: number,
  revisionId: number,
  actor?: EntryActor,
): Promise<SaveResult | { ok: false; reason: "not-found" }> {
  const rev = (await database(env).select().from(entryRevision).where(and(eq(entryRevision.id, revisionId), eq(entryRevision.entryType, type), eq(entryRevision.entryId, id))).limit(1))[0] ?? null;
  if (!rev) return { ok: false, reason: "not-found" };
  let snapshot: Record<string, unknown> = {};
  try { snapshot = JSON.parse(rev.snapshot) as Record<string, unknown>; } catch { return { ok: false, reason: "not-found" }; }
  const existing = await findEntry(env, type, id, actor);
  if (!existing) return { ok: false, reason: "not-found" };
  return updateEntry(env, type, id, {
    title: String(snapshot.title ?? existing.title),
    slug: String(snapshot.slug ?? existing.slug),
    published: typeof snapshot.published === "boolean" ? snapshot.published : existing.published,
    thumbnailId: (snapshot.thumbnailId as string | null | undefined) ?? existing.thumbnailId,
    parentId: (snapshot.parentId as number | null | undefined) ?? existing.parentId,
    weight: typeof snapshot.weight === "number" ? snapshot.weight : existing.weight,
    excerpt: String(snapshot.excerpt ?? existing.excerpt ?? ""),
    metaDescription: String(snapshot.metaDescription ?? existing.metaDescription ?? ""),
    noindex: typeof snapshot.noindex === "boolean" ? snapshot.noindex : existing.noindex,
    publishAt: snapshot.publishAt ? new Date(String(snapshot.publishAt)) : null,
    ogImageId: (snapshot.ogImageId as string | null | undefined) ?? existing.ogImageId,
    data: (snapshot.data && typeof snapshot.data === "object" ? snapshot.data as Record<string, unknown> : existing.data),
    content: typeof snapshot.content === "string" ? snapshot.content : existing.content,
    termIds: Array.isArray(snapshot.termIds) ? snapshot.termIds.map((v) => Number(v)).filter(Number.isSafeInteger) : existing.termIds,
  }, actor);
}

export async function listContentTypes(env: AppEnv["Bindings"]) {
  return database(env).select().from(contentType).orderBy(asc(contentType.name));
}

export async function findContentType(env: AppEnv["Bindings"], slug: string) {
  return (await database(env).select().from(contentType).where(eq(contentType.slug, slug)).limit(1))[0] ?? null;
}

export function slugify(title: string, fallback = "entry"): string {
  return slugifyValue(title, fallback);
}
