import { and, desc, eq, like, or } from "drizzle-orm";
import { entry } from "../../db/app-schema";
import { database } from "../../db/client";
import { canonicalEntryPath } from "../../lib/entry-urls";
import { publicEntryCondition } from "../admin/entries/backend";
import type { AppEnv } from "../../types";

export interface SearchResult {
  id: number;
  type: string;
  title: string;
  href: string;
  modifiedAt: Date;
  snippet: string;
}

function snippetOf(value: string, max = 180): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Basic search over published entries by title, slug, excerpt and meta description. */
export async function searchEntries(
  env: AppEnv["Bindings"],
  query: string,
  limit = 20,
): Promise<SearchResult[]> {
  const q = query.trim().slice(0, 200);
  if (q.length < 2) return [];
  const pattern = `%${q.replace(/[%_\\]/g, "")}%`;
  const db = database(env);
  const rows = await db
    .select({
      id: entry.id,
      type: entry.type,
      slug: entry.slug,
      title: entry.title,
      parentId: entry.parentId,
      modifiedAt: entry.modifiedAt,
      excerpt: (entry as any).excerpt,
      metaDescription: (entry as any).metaDescription,
    })
    .from(entry)
    .where(
      and(
        publicEntryCondition(),
        eq((entry as any).noindex, false),
        or(
          like(entry.title, pattern),
          like(entry.slug, pattern),
          like((entry as any).excerpt, pattern),
          like((entry as any).metaDescription, pattern),
        ),
      ),
    )
    .orderBy(desc(entry.modifiedAt))
    .limit(Math.max(1, Math.min(limit, 50)));

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      href: await canonicalEntryPath(env, row),
      modifiedAt: row.modifiedAt,
      snippet: snippetOf(String((row as any).excerpt || (row as any).metaDescription || "")),
    })),
  );
}
