/**
 * The data of the media library, for the admin.
 *
 * The files live in R2, the metadata in D1.
 */

import { and, asc, count, desc, eq, inArray, like, sql, type SQL } from "drizzle-orm";
import { media, termAssignment } from "../../../db/app-schema";
import { database } from "../../../db/client";
import { getAssignedTermIds, setAssignedTermIds } from "../taxonomy/backend";
import type { AppEnv } from "../../../types";

/** One file of the media library. */
export type MediaRow = typeof media.$inferSelect & { termIds?: number[] };

async function withTermIds(env: AppEnv["Bindings"], rows: typeof media.$inferSelect[]): Promise<MediaRow[]> {
  return Promise.all(rows.map(async (row) => ({ ...row, termIds: await getAssignedTermIds(env, "media", row.id) })));
}

/** One page of the media library. */
export interface MediaList {
  /** The files of the page, the ones uploaded last first. */
  items: MediaRow[];
  /** How many files match. */
  total: number;
  /** The page, starting at 1. */
  page: number;
  /** The files per page. */
  perPage: number;
}

/** Escapes the wildcards of a `LIKE` pattern. */
function escapeLike(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

/** One page of the files of the library, the ones uploaded last first. */
export async function listMedia(
  env: AppEnv["Bindings"],
  { page = 1, perPage = 30, query = "" }: { page?: number; perPage?: number; query?: string } = {},
): Promise<MediaList> {
  const db = database(env);
  const where = query
    ? sql`${media.filename} like ${`%${escapeLike(query)}%`} escape '\\'`
    : undefined;
  const counted = await db.select({ total: count() }).from(media).where(where).limit(1);
  const total = counted[0]?.total ?? 0;
  const items = await db
    .select()
    .from(media)
    .where(where)
    .orderBy(desc(media.uploadedAt))
    .limit(perPage)
    .offset((page - 1) * perPage);
  return { items: await withTermIds(env, items), total, page, perPage };
}

export function parseTermIds(value: unknown): number[] | undefined {
  if (value == null) return undefined;
  if (Array.isArray(value)) return value.map((v) => Number(v)).filter(Number.isSafeInteger);
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => Number(v)).filter(Number.isSafeInteger);
    } catch {}
    return value.split(",").map((v) => Number(v.trim())).filter(Number.isSafeInteger);
  }
  return undefined;
}

export interface MediaListQuery {
  ids?: string[];
  q?: string;
  termIds?: number[];
  sortField?: "id" | "filename" | "uploadedAt" | "size";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryMedia(
  env: AppEnv["Bindings"],
  query: MediaListQuery,
): Promise<{ rows: MediaRow[]; total: number }> {
  const db = database(env);
  const filters: SQL[] = [];
  if (query.ids && query.ids.length > 0) filters.push(inArray(media.id, query.ids));
  if (query.q) filters.push(like(media.filename, `%${query.q.slice(0, 100)}%`));
  if (query.termIds && query.termIds.length > 0) {
    const assigned = await db
      .select({ entityId: termAssignment.entityId })
      .from(termAssignment)
      .where(and(eq(termAssignment.entityType, "media"), inArray(termAssignment.termId, query.termIds)));
    const ids = [...new Set(assigned.map((r) => r.entityId))];
    if (ids.length === 0) return { rows: [], total: 0 };
    filters.push(inArray(media.id, ids));
  }
  const where = filters.length ? and(...filters) : undefined;
  const col =
    query.sortField === "filename" ? media.filename :
    query.sortField === "id" ? media.id :
    query.sortField === "size" ? media.size :
    media.uploadedAt;
  const orderBy = query.sortOrder === "ASC" ? asc(col) : desc(col);
  const [rows, totalRows] = await Promise.all([
    db.select().from(media).where(where).orderBy(orderBy).limit(query.limit).offset(query.offset),
    db.select({ value: count() }).from(media).where(where),
  ]);
  return { rows: await withTermIds(env, rows), total: Number(totalRows[0]?.value ?? 0) };
}

/** The file with the key, with its bytes. */
export async function findMediaFile(
  env: AppEnv["Bindings"],
  key: string,
): Promise<{ file: R2ObjectBody; row: MediaRow } | null> {
  const file = await env.MEDIA_R2.get(key);
  if (!file) {
    return null;
  }
  const row =
    (await database(env).select().from(media).where(eq(media.r2Key, key)).limit(1))[0] ?? null;
  if (!row) {
    return null;
  }
  return { file, row };
}

function clampFocal(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(1, n));
}

/** Stores an upload in R2 and its metadata in D1. */
export async function uploadMedia(
  env: AppEnv["Bindings"],
  upload: File,
  meta: { alt?: string; caption?: string; credit?: string; focalX?: unknown; focalY?: unknown } = {},
  termIds: number[] = [],
): Promise<{ id: string; url: string; alt: string; termIds: number[] }> {
  const key = `${crypto.randomUUID()}_${upload.name || "upload"}`;
  const body = await upload.arrayBuffer();
  await env.MEDIA_R2.put(key, body, {
    httpMetadata: { contentType: upload.type || "application/octet-stream" },
  });
  const url = `/media/file/${encodeURIComponent(key)}`;
  const id = crypto.randomUUID();
  await database(env).insert(media).values({
    id,
    filename: upload.name || "upload",
    r2Key: key,
    url,
    mime: upload.type || null,
    size: upload.size,
    alt: String(meta.alt ?? ""),
    caption: String(meta.caption ?? ""),
    credit: String(meta.credit ?? ""),
    focalX: clampFocal(meta.focalX),
    focalY: clampFocal(meta.focalY),
  } as any);
  await setAssignedTermIds(env, "media", id, termIds);
  return { id, url, alt: String(meta.alt ?? ""), termIds: await getAssignedTermIds(env, "media", id) };
}

/** Returns one media row with term assignments. */
export async function findMedia(env: AppEnv["Bindings"], id: string): Promise<MediaRow | null> {
  const row = (await database(env).select().from(media).where(eq(media.id, id)).limit(1))[0] ?? null;
  if (!row) return null;
  return { ...row, termIds: await getAssignedTermIds(env, "media", id) };
}

/** Changes the metadata of a file. */
export async function updateMedia(
  env: AppEnv["Bindings"],
  id: string,
  {
    alt,
    caption,
    credit,
    focalX,
    focalY,
    termIds,
  }: { alt?: string; caption?: string; credit?: string; focalX?: unknown; focalY?: unknown; termIds?: number[] },
): Promise<MediaRow | null> {
  const set: Record<string, unknown> = {};
  if (alt !== undefined) set.alt = String(alt ?? "");
  if (caption !== undefined) set.caption = String(caption ?? "");
  if (credit !== undefined) set.credit = String(credit ?? "");
  if (focalX !== undefined) set.focalX = clampFocal(focalX);
  if (focalY !== undefined) set.focalY = clampFocal(focalY);
  if (Object.keys(set).length === 0 && !Array.isArray(termIds)) {
    return findMedia(env, id);
  }
  const updated = Object.keys(set).length
    ? await database(env).update(media).set(set as any).where(eq(media.id, id)).returning()
    : await database(env).select().from(media).where(eq(media.id, id)).limit(1);
  if (!updated[0]) return null;
  if (Array.isArray(termIds)) await setAssignedTermIds(env, "media", id, termIds);
  return { ...updated[0], termIds: await getAssignedTermIds(env, "media", id) };
}

/** Deletes a file from R2 and its metadata from D1. */
export async function deleteMedia(env: AppEnv["Bindings"], id: string): Promise<boolean> {
  const db = database(env);
  const row = (await db.select().from(media).where(eq(media.id, id)).limit(1))[0] ?? null;
  if (!row) {
    return false;
  }
  await env.MEDIA_R2.delete(row.r2Key);
  await db.delete(media).where(eq(media.id, id));
  await setAssignedTermIds(env, "media", id, []);
  return true;
}
