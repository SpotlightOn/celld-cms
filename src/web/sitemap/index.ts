/**
 * XML sitemap for public, indexable pages and posts.
 */

import { and, eq } from "drizzle-orm";
import { entry } from "../../db/app-schema";
import { database } from "../../db/client";
import { canonicalEntryPath } from "../../lib/entry-urls";
import { getSettings } from "../../lib/settings";
import { publicEntryCondition } from "../admin/entries/backend";
import { homeSlugFromSetting } from "../pages/index";
import type { Route } from "../route";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry(loc: string, lastmod?: Date | null): string {
  const last = lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : "";
  return `<url><loc>${escapeXml(loc)}</loc>${last}</url>`;
}

/** `/sitemap.xml` — sitemap of public pages and posts. */
export const sitemapRoute: Route = {
  path: "/sitemap.xml",
  handler: async (c) => {
    const origin = new URL(c.req.url).origin;
    const db = database(c.env);
    const settings = await getSettings(c.env);
    const homeSlug = homeSlugFromSetting(settings.home);

    const [pages, posts] = await Promise.all([
      db
        .select({ id: entry.id, type: entry.type, slug: entry.slug, parentId: entry.parentId, modifiedAt: entry.modifiedAt, noindex: (entry as any).noindex })
        .from(entry)
        .where(and(eq(entry.type, "page"), publicEntryCondition(), eq((entry as any).noindex, false))),
      db
        .select({ id: entry.id, type: entry.type, slug: entry.slug, parentId: entry.parentId, modifiedAt: entry.modifiedAt, noindex: (entry as any).noindex })
        .from(entry)
        .where(and(eq(entry.type, "post"), publicEntryCondition(), eq((entry as any).noindex, false))),
    ]);

    const pageUrls = await Promise.all(
      pages
        .filter((item) => !(homeSlug && item.slug === homeSlug))
        .map(async (item) => urlEntry(`${origin}${await canonicalEntryPath(c.env, item)}`, item.modifiedAt)),
    );
    const postUrls = await Promise.all(
      posts.map(async (item) => urlEntry(`${origin}${await canonicalEntryPath(c.env, item)}`, item.modifiedAt)),
    );

    const entries = [
      urlEntry(`${origin}/`),
      urlEntry(`${origin}/hi`),
      urlEntry(`${origin}/contact`),
      ...pageUrls,
      ...postUrls,
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`;
    return new Response(xml, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  },
};

/** Routes of the sitemap. */
export const routes: readonly Route[] = [sitemapRoute];
