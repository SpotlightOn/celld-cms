/**
 * The data of the taxonomies, for the admin.
 *
 * A taxonomy (vocabulary) groups terms; terms can be assigned to entities of
 * the types the taxonomy allows (pages today, others later).
 */

import { and, asc, count, desc, eq, inArray, like, type SQL } from "drizzle-orm";
import { taxonomy, term, termAssignment } from "../../../db/app-schema";
import { database } from "../../../db/client";
import { parseId } from "../../../lib/parse";
import { slugify as slugifyValue } from "../../../lib/slug";
import type { AppEnv } from "../../../types";

export type TaxonomyRow = typeof taxonomy.$inferSelect;
export type TermRow = typeof term.$inferSelect;

export interface TaxonomyInput {
  slug: string;
  name: string;
  entityTypes: string;
  description: string;
}

const GALLERY_TAXONOMY = {
  slug: "gallery",
  name: "Gallery",
  entityTypes: "media",
  description: "",
} as const;

async function ensureGalleryTaxonomy(env: AppEnv["Bindings"]): Promise<TaxonomyRow | null> {
  const db = database(env);
  return (async () => {
    const existing = (await db.select().from(taxonomy).where(eq(taxonomy.slug, GALLERY_TAXONOMY.slug)).limit(1))[0];
    if (existing) return existing;
    try {
      const rows = await db
        .insert(taxonomy)
        .values({
          slug: GALLERY_TAXONOMY.slug,
          name: GALLERY_TAXONOMY.name,
          entityTypes: normalizeEntityTypes(GALLERY_TAXONOMY.entityTypes),
          description: GALLERY_TAXONOMY.description,
        })
        .onConflictDoNothing()
        .returning();
      if (rows[0]) return rows[0];
    } catch {}
    return (await db.select().from(taxonomy).where(eq(taxonomy.slug, GALLERY_TAXONOMY.slug)).limit(1))[0] ?? null;
  })();
}

async function ensureBuiltinTaxonomies(env: AppEnv["Bindings"]): Promise<void> {
  await ensureGalleryTaxonomy(env);
}

export interface TermInput {
  taxonomyId: number;
  slug: string;
  name: string;
  description: string;
  parentId: number | null;
  weight: number;
}

export type TaxonomySave = { ok: true; row: TaxonomyRow } | { ok: false; reason: "slug-taken" };
export type TermSave = { ok: true; row: TermRow } | { ok: false; reason: "slug-taken" };

/** Normalizes entity types to a comma-separated list of slugs. */
export function normalizeEntityTypes(value: string): string {
  const types = value
    .split(/[,\s]+/)
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  return types.length > 0 ? [...new Set(types)].join(",") : "page";
}

/** The id from the path; null when it is not a number. */
export function idOf(value: string | undefined): number | null {
  return parseId(value);
}

export async function listTaxonomies(env: AppEnv["Bindings"]): Promise<TaxonomyRow[]> {
  await ensureBuiltinTaxonomies(env);
  return database(env).select().from(taxonomy).orderBy(asc(taxonomy.name));
}

export interface TaxonomyListQuery {
  q?: string;
  slug?: string;
  sortField?: "id" | "name" | "slug";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryTaxonomies(
  env: AppEnv["Bindings"],
  query: TaxonomyListQuery,
): Promise<{ rows: TaxonomyRow[]; total: number }> {
  await ensureBuiltinTaxonomies(env);
  const db = database(env);
  const filters: SQL[] = [];
  if (query.q) filters.push(like(taxonomy.name, `%${query.q.slice(0, 100)}%`));
  if (query.slug) filters.push(eq(taxonomy.slug, query.slug));
  const where = filters.length ? and(...filters) : undefined;
  const col = query.sortField === "slug" ? taxonomy.slug : query.sortField === "id" ? taxonomy.id : taxonomy.name;
  const orderBy = query.sortOrder === "DESC" ? desc(col) : asc(col);
  const [rows, totalRows] = await Promise.all([
    db.select().from(taxonomy).where(where).orderBy(orderBy).limit(query.limit).offset(query.offset),
    db.select({ value: count() }).from(taxonomy).where(where),
  ]);
  return { rows, total: Number(totalRows[0]?.value ?? 0) };
}

export async function findTaxonomy(env: AppEnv["Bindings"], id: number): Promise<TaxonomyRow | null> {
  await ensureBuiltinTaxonomies(env);
  return (await database(env).select().from(taxonomy).where(eq(taxonomy.id, id)).limit(1))[0] ?? null;
}

export async function createTaxonomy(env: AppEnv["Bindings"], input: TaxonomyInput): Promise<TaxonomySave> {
  try {
    const rows = await database(env)
      .insert(taxonomy)
      .values({
        slug: input.slug,
        name: input.name,
        entityTypes: normalizeEntityTypes(input.entityTypes),
        description: input.description,
      })
      .returning();
    const row = rows[0];
    return row ? { ok: true, row } : { ok: false, reason: "slug-taken" };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function updateTaxonomy(env: AppEnv["Bindings"], id: number, input: TaxonomyInput): Promise<TaxonomySave> {
  try {
    const rows = await database(env)
      .update(taxonomy)
      .set({
        slug: input.slug,
        name: input.name,
        entityTypes: normalizeEntityTypes(input.entityTypes),
        description: input.description,
      })
      .where(eq(taxonomy.id, id))
      .returning();
    const row = rows[0];
    return row ? { ok: true, row } : { ok: false, reason: "slug-taken" };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function deleteTaxonomy(env: AppEnv["Bindings"], id: number): Promise<boolean | "protected"> {
  const db = database(env);
  const existing = (await db.select().from(taxonomy).where(eq(taxonomy.id, id)).limit(1))[0] ?? null;
  if (!existing) return false;
  if (existing.slug === GALLERY_TAXONOMY.slug) return "protected";
  const terms = await db.select({ id: term.id }).from(term).where(eq(term.taxonomyId, id));
  const termIds = terms.map((row) => row.id);
  if (termIds.length > 0) {
    await db.delete(termAssignment).where(inArray(termAssignment.termId, termIds));
    await db.delete(term).where(eq(term.taxonomyId, id));
  }
  const deleted = await db.delete(taxonomy).where(eq(taxonomy.id, id)).returning();
  return deleted.length > 0;
}

export async function listTerms(env: AppEnv["Bindings"], taxonomyId: number): Promise<TermRow[]> {
  return database(env)
    .select()
    .from(term)
    .where(eq(term.taxonomyId, taxonomyId))
    .orderBy(asc(term.weight), asc(term.name));
}

export interface TermListQuery {
  taxonomyId?: number;
  q?: string;
  sortField?: "id" | "name" | "slug" | "weight" | "taxonomyId";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryTerms(
  env: AppEnv["Bindings"],
  query: TermListQuery,
): Promise<{ rows: TermRow[]; total: number }> {
  const db = database(env);
  const filters: SQL[] = [];
  if (query.taxonomyId != null) filters.push(eq(term.taxonomyId, query.taxonomyId));
  if (query.q) filters.push(like(term.name, `%${query.q.slice(0, 100)}%`));
  const where = filters.length ? and(...filters) : undefined;
  const col =
    query.sortField === "name" ? term.name :
    query.sortField === "slug" ? term.slug :
    query.sortField === "id" ? term.id :
    query.sortField === "taxonomyId" ? term.taxonomyId :
    term.weight;
  const orderBy = query.sortOrder === "DESC" ? desc(col) : asc(col);
  const [rows, totalRows] = await Promise.all([
    db.select().from(term).where(where).orderBy(orderBy, asc(term.name)).limit(query.limit).offset(query.offset),
    db.select({ value: count() }).from(term).where(where),
  ]);
  return { rows, total: Number(totalRows[0]?.value ?? 0) };
}

export async function findTerm(env: AppEnv["Bindings"], id: number): Promise<TermRow | null> {
  return (await database(env).select().from(term).where(eq(term.id, id)).limit(1))[0] ?? null;
}

export async function createTerm(env: AppEnv["Bindings"], input: TermInput): Promise<TermSave> {
  try {
    const rows = await database(env)
      .insert(term)
      .values({
        taxonomyId: input.taxonomyId,
        slug: input.slug,
        name: input.name,
        description: input.description,
        parentId: input.parentId,
        weight: input.weight,
      })
      .returning();
    const row = rows[0];
    return row ? { ok: true, row } : { ok: false, reason: "slug-taken" };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function updateTerm(env: AppEnv["Bindings"], id: number, input: Omit<TermInput, "taxonomyId">): Promise<TermSave> {
  try {
    const rows = await database(env)
      .update(term)
      .set({
        slug: input.slug,
        name: input.name,
        description: input.description,
        parentId: input.parentId,
        weight: input.weight,
      })
      .where(eq(term.id, id))
      .returning();
    const row = rows[0];
    return row ? { ok: true, row } : { ok: false, reason: "slug-taken" };
  } catch {
    return { ok: false, reason: "slug-taken" };
  }
}

export async function deleteTerm(env: AppEnv["Bindings"], id: number): Promise<boolean> {
  const db = database(env);
  await db.delete(termAssignment).where(eq(termAssignment.termId, id));
  const deleted = await db.delete(term).where(eq(term.id, id)).returning();
  return deleted.length > 0;
}

export async function taxonomiesForEntity(
  env: AppEnv["Bindings"],
  entityType: string,
): Promise<{ taxonomy: TaxonomyRow; terms: TermRow[] }[]> {
  const all = await listTaxonomies(env);
  const matching = all.filter((row) =>
    row.entityTypes
      .split(",")
      .map((part) => part.trim())
      .includes(entityType),
  );
  const result: { taxonomy: TaxonomyRow; terms: TermRow[] }[] = [];
  for (const tax of matching) {
    result.push({ taxonomy: tax, terms: await listTerms(env, tax.id) });
  }
  return result;
}

export async function getAssignedTermIds(
  env: AppEnv["Bindings"],
  entityType: string,
  entityId: string,
): Promise<number[]> {
  const rows = await database(env)
    .select({ termId: termAssignment.termId })
    .from(termAssignment)
    .where(and(eq(termAssignment.entityType, entityType), eq(termAssignment.entityId, entityId)));
  return rows.map((row) => row.termId);
}

export async function setAssignedTermIds(
  env: AppEnv["Bindings"],
  entityType: string,
  entityId: string,
  termIds: number[],
): Promise<void> {
  const db = database(env);
  await db
    .delete(termAssignment)
    .where(and(eq(termAssignment.entityType, entityType), eq(termAssignment.entityId, entityId)));
  const unique = [...new Set(termIds)].filter(Number.isSafeInteger);
  if (unique.length === 0) {
    return;
  }
  await db.insert(termAssignment).values(unique.map((termId) => ({ termId, entityType, entityId })));
}

export async function getAssignedTerms(
  env: AppEnv["Bindings"],
  entityType: string,
  entityId: string,
): Promise<TermRow[]> {
  const ids = await getAssignedTermIds(env, entityType, entityId);
  if (ids.length === 0) return [];
  return database(env).select().from(term).where(inArray(term.id, ids));
}

export function slugify(value: string): string {
  return slugifyValue(value, "item");
}
