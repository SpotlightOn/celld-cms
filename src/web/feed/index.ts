/**
 * RSS feed for published posts.
 */

import { and, desc, eq } from "drizzle-orm";
import { entry } from "../../db/app-schema";
import { database } from "../../db/client";
import { canonicalEntryPath } from "../../lib/entry-urls";
import { getSettings } from "../../lib/settings";
import { publicEntryCondition } from "../admin/entries/backend";
import type { Route } from "../route";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRfc2822(date: Date): string {
  return date.toUTCString();
}

/** `/feed.xml` — RSS feed of published posts. */
export const feedRoute: Route = {
  path: "/feed.xml",
  handler: async (c) => {
    const origin = new URL(c.req.url).origin;
    const settings = await getSettings(c.env);
    const siteName = settings.siteName || "Site";
    const db = database(c.env);
    const posts = await db
      .select({ id: entry.id, type: entry.type, slug: entry.slug, title: entry.title, excerpt: (entry as any).excerpt, parentId: entry.parentId, createdAt: entry.createdAt, modifiedAt: entry.modifiedAt })
      .from(entry)
      .where(and(eq(entry.type, "post"), publicEntryCondition(), eq((entry as any).noindex, false)))
      .orderBy(desc(entry.createdAt))
      .limit(50);

    const items = await Promise.all(
      posts.map(async (post) => {
        const link = `${origin}${await canonicalEntryPath(c.env, post)}`;
        const pubDate = post.createdAt instanceof Date ? toRfc2822(post.createdAt) : "";
        const guid = escapeXml(link);
        const desc = String((post as any).excerpt ?? "").trim();
        return `<item><title>${escapeXml(post.title)}</title><link>${escapeXml(link)}</link><guid isPermaLink="true">${guid}</guid>${pubDate ? `<pubDate>${escapeXml(pubDate)}</pubDate>` : ""}${desc ? `<description>${escapeXml(desc)}</description>` : ""}</item>`;
      }),
    );

    const self = `${origin}/feed.xml`;
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${escapeXml(siteName)}</title><link>${escapeXml(origin + "/")}</link><description>${escapeXml(siteName)}</description><atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml" />${items.join("")}</channel></rss>`;
    return new Response(xml, {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=1800",
      },
    });
  },
};

export const routes: readonly Route[] = [feedRoute];
