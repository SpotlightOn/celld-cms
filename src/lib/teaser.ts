import { and, asc, desc, eq, ne } from "drizzle-orm";
import { entry, media } from "../db/app-schema";
import { database } from "../db/client";
import { canonicalEntryPath } from "./entry-urls";
import { publicEntryCondition } from "../web/admin/entries/backend";
import type { AppEnv } from "../types";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type TeaserPage = {
  id: number;
  type: string;
  title: string;
  slug: string;
  parentId: number | null;
  modifiedAt: Date;
  thumbnailUrl: string | null;
  thumbnailAlt: string | null;
  thumbnailFocalX: number | null;
  thumbnailFocalY: number | null;
};

const teaserColumns = {
  id: entry.id,
  type: entry.type,
  title: entry.title,
  slug: entry.slug,
  parentId: entry.parentId,
  modifiedAt: entry.modifiedAt,
  thumbnailUrl: media.url,
  thumbnailAlt: media.alt,
  thumbnailFocalX: (media as any).focalX,
  thumbnailFocalY: (media as any).focalY,
};

/** Replaces dynamic teaser placeholders in rendered HTML. */
export async function renderTeasers(
  html: string,
  env: AppEnv["Bindings"],
  options: { currentPageId?: number } = {},
): Promise<string> {
  const pattern = /<div class="pb-teaser pb-block" data-teaser="(pages|children)"(?: data-count="(\d+)")?(?: data-title="([^"]*)")?(?:\s*\/>|>\s*<\/div>)/g;
  const matches = [...html.matchAll(pattern)];
  if (matches.length === 0) return html;

  const db = database(env);
  const base = [eq(entry.type, "page"), publicEntryCondition(), eq((entry as any).noindex, false)];
  const counts = matches
    .filter((m) => m[1] === "pages")
    .map((m) => Math.min(Math.max(Number(m[2] || "3") || 3, 1), 12));
  const maxCount = counts.length ? Math.max(...counts) : 0;

  const pages: TeaserPage[] =
    maxCount > 0
      ? ((await db
          .select(teaserColumns)
          .from(entry)
          .leftJoin(media, eq(entry.thumbnailId, media.id))
          .where(
            options.currentPageId
              ? and(...base, ne(entry.id, options.currentPageId))
              : and(...base),
          )
          .orderBy(desc(entry.modifiedAt))
          .limit(maxCount)) as TeaserPage[])
      : [];

  const children: TeaserPage[] = matches.some((m) => m[1] === "children") && options.currentPageId
    ? ((await db
        .select(teaserColumns)
        .from(entry)
        .leftJoin(media, eq(entry.thumbnailId, media.id))
        .where(and(...base, eq(entry.parentId, options.currentPageId)))
        .orderBy(asc(entry.weight), asc(entry.id))) as TeaserPage[])
    : [];

  const hrefs = new Map<number, string>();
  await Promise.all(
    [...pages, ...children].map(async (item) => {
      hrefs.set(item.id, await canonicalEntryPath(env, item));
    }),
  );

  const cards = (items: TeaserPage[], withImage: boolean): string =>
    items.length === 0
      ? '<p class="pb-teaser__empty">No pages yet.</p>'
      : `<div class="pb-teaser__grid">${items
          .map((item) => {
            const href = escapeHtml(hrefs.get(item.id) ?? `/page/${encodeURIComponent(item.slug)}`);
            const focal = withImage && item.thumbnailUrl && typeof item.thumbnailFocalX === "number" && typeof item.thumbnailFocalY === "number"
              ? ` style="object-position:${(item.thumbnailFocalX * 100).toFixed(2)}% ${(item.thumbnailFocalY * 100).toFixed(2)}%"`
              : "";
            const image = withImage && item.thumbnailUrl
              ? `<img class="pb-teaser__card-image" src="${escapeHtml(item.thumbnailUrl)}" alt="${escapeHtml(item.thumbnailAlt ?? "")}" loading="lazy" decoding="async"${focal} />`
              : "";
            return `<a class="pb-teaser__card" href="${href}">${image}<span class="pb-teaser__card-title">${escapeHtml(item.title)}</span></a>`;
          })
          .join("")}</div>`;

  let result = html;
  for (const match of matches) {
    const kind = match[1];
    const count = Math.min(Math.max(Number(match[2] || "3") || 3, 1), 12);
    const title = String(match[3] ?? "").trim();
    const slice = kind === "children" ? children : pages.slice(0, count);
    const heading = title ? `<h2 class="pb-teaser__title">${escapeHtml(title)}</h2>` : "";
    const replacement = `<section class="pb-teaser pb-block" data-teaser="${kind}">${heading}${cards(slice, kind === "children")}</section>`;
    result = result.replace(match[0], replacement);
  }
  return result;
}
