import { and, count, desc, eq } from "drizzle-orm";
import { entry, media } from "../../db/app-schema";
import { database } from "../../db/client";
import { canonicalEntryPath } from "../../lib/entry-urls";
import { publicEntryCondition } from "../admin/entries/backend";
import type { AppEnv } from "../../types";

export type BlogPost = {
  id: number;
  title: string;
  href: string;
  date: string;
  thumbnailUrl: string | null;
  thumbnailFocalX: number | null;
  thumbnailFocalY: number | null;
};

/** Total number of published posts. */
export async function countBlogPosts(env: AppEnv["Bindings"]): Promise<number> {
  const rows = await database(env)
    .select({ value: count() })
    .from(entry)
    .where(and(eq(entry.type, "post"), publicEntryCondition(), eq((entry as any).noindex, false)));
  return Number(rows[0]?.value ?? 0);
}

/** One page of published posts, newest first. */
export async function queryBlogPosts(
  env: AppEnv["Bindings"],
  page: number,
  perPage: number,
): Promise<BlogPost[]> {
  const rows = await database(env)
    .select({
      id: entry.id,
      type: entry.type,
      title: entry.title,
      slug: entry.slug,
      parentId: entry.parentId,
      createdAt: entry.createdAt,
      thumbnailUrl: media.url,
      thumbnailFocalX: (media as any).focalX,
      thumbnailFocalY: (media as any).focalY,
    })
    .from(entry)
    .leftJoin(media, eq(entry.thumbnailId, media.id))
    .where(and(eq(entry.type, "post"), publicEntryCondition(), eq((entry as any).noindex, false)))
    .orderBy(desc(entry.createdAt))
    .limit(perPage)
    .offset((page - 1) * perPage);

  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      title: row.title,
      href: await canonicalEntryPath(env, row),
      date: row.createdAt instanceof Date ? row.createdAt.toISOString().slice(0, 10) : "",
      thumbnailUrl: row.thumbnailUrl ?? null,
      thumbnailFocalX: typeof (row as any).thumbnailFocalX === "number" ? (row as any).thumbnailFocalX : null,
      thumbnailFocalY: typeof (row as any).thumbnailFocalY === "number" ? (row as any).thumbnailFocalY : null,
    })),
  );
}
