/**
 * Public content routes (pages, posts, generic entries).
 *
 * Supports flat and hierarchical slug paths; canonical form follows the
 * `hierarchicalUrls` setting and the alternate form redirects.
 */

import { and, eq } from "drizzle-orm";
import type { Crumb } from "../../components/breadcrumbs";
import { entry } from "../../db/app-schema";
import { database } from "../../db/client";
import { canonicalEntryPath, flatEntryPath, hierarchicalEntryPath, isHierarchicalUrls } from "../../lib/entry-urls";
import { sessionOf } from "../../lib/auth/context";
import { useResponsiveImages } from "../../lib/image-presets";
import { getSettings } from "../../lib/settings";
import type { Route } from "../route";
import { findEntryBySlug, getEntryAncestors, getEntryPath, isPublicEntry, resolveEntryByPath } from "../admin/entries/backend";
import { loadSiteShell } from "../../lib/site-menus";
import { renderContentPage } from "./view";

export function homeSlugFromSetting(value: string | undefined): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const normalized = raw.replace(/^\/+/, "").replace(/^page\//, "").trim();
  if (!normalized) return null;
  // home may be stored as a path; use last segment as slug identifier
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? null;
}

function parseBody(data: unknown): string {
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const body = (data as any).body;
    return typeof body === "string" ? body : "";
  }
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      return parsed && typeof parsed.body === "string" ? parsed.body : "";
    } catch {}
  }
  return "";
}

function pathSegments(raw: string): string[] {
  return raw
    .split("/")
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    })
    .filter(Boolean);
}

function samePath(a: string, b: string): boolean {
  const na = "/" + a.replace(/^\/+|\/+$/g, "");
  const nb = "/" + b.replace(/^\/+|\/+$/g, "");
  return na === nb;
}

async function buildCrumbs(
  c: Parameters<Route["handler"]>[0],
  row: { id: number; type: string; slug: string; title: string; parentId?: number | null },
): Promise<Crumb[] | undefined> {
  const crumbs: Crumb[] = [{ label: "Home", href: "/" }];
  if (row.parentId != null) {
    const ancestors = await getEntryAncestors(c.env, { id: row.id, type: row.type, parentId: row.parentId ?? null });
    for (const ancestor of ancestors) {
      crumbs.push({ label: ancestor.title, href: await canonicalEntryPath(c.env, ancestor) });
    }
  }
  crumbs.push({ label: row.title });
  return crumbs;
}

async function renderResolvedEntry(
  c: Parameters<Route["handler"]>[0],
  row: { id: number; type: string; slug: string; title: string; published: boolean; publishAt?: Date | null; noindex?: boolean; excerpt?: string; metaDescription?: string; ogImageId?: string | null; thumbnailId?: string | null; authorId?: string | null; data: any; parentId?: number | null; createdAt?: Date; modifiedAt?: Date },
  canonical: string,
): Promise<Response> {
  if (!isPublicEntry(row as any)) return c.notFound();
  const menus = await loadSiteShell(c.env);
  const origin = new URL(c.req.url).origin;
  const crumbs = await buildCrumbs(c, row);
  return c.html(
    await renderContentPage(
      c.req.path,
      sessionOf(c),
      { id: row.id, title: row.title, content: parseBody(row.data), authorId: row.authorId ?? null, type: row.type },
      {
        site: menus,
        responsiveImages: useResponsiveImages(c.env),
        env: c.env,
        page: Number(c.req.query("page")) || 1,
        canonical: `${origin}${canonical}`,
        crumbs,
        robots: row.noindex ? "noindex,nofollow" : undefined,
        description: row.metaDescription || row.excerpt || undefined,
        ogImageId: row.ogImageId ?? row.thumbnailId ?? null,
        createdAt: row.createdAt,
        modifiedAt: row.modifiedAt,
      },
    ),
  );
}

async function resolveAndRender(
  c: Parameters<Route["handler"]>[0],
  type: string,
  rawPath: string,
  opts?: { redirectHome?: boolean; forceFlatCanonical?: boolean },
): Promise<Response> {
  const segments = pathSegments(rawPath);
  if (segments.length === 0) return c.notFound();

  let found: any = null;
  if (segments.length > 1) {
    found = await resolveEntryByPath(c.env, type, segments);
  }
  if (!found && segments.length === 1) {
    // try hierarchical resolution first for roots, then flat slug lookup anywhere
    found = (await resolveEntryByPath(c.env, type, segments)) ?? (await findEntryBySlug(c.env, type, segments[0]!));
  }
  if (!found && segments.length > 1) {
    // compat: maybe flat slug used as single trailing segment in wrong place? try by last segment
    found = await findEntryBySlug(c.env, type, segments[segments.length - 1]!);
  }
  if (!found) return c.notFound();

  // home page: redirect configured home page URL(s) to /
  if (opts?.redirectHome && type === "page") {
    const settings = await getSettings(c.env);
    const homeSlug = homeSlugFromSetting(settings.home);
    if (homeSlug && found.slug === homeSlug) {
      return c.redirect("/", 301);
    }
  }

  const hierarchical = await isHierarchicalUrls(c.env);
  let canonical: string;
  if (opts?.forceFlatCanonical) {
    canonical = flatEntryPath(found.type, found.slug);
  } else {
    canonical = hierarchical
      ? hierarchicalEntryPath(found.type, await getEntryPath(c.env, found))
      : flatEntryPath(found.type, found.slug);
  }

  const requestPath = "/" + c.req.path.replace(/^\/+/, "");
  if (!samePath(requestPath, canonical)) {
    return c.redirect(canonical, 301);
  }

  return renderResolvedEntry(c, found, canonical);
}

/** `/page/*` — a content page (flat or hierarchical path). */
export const contentPageRoute: Route = {
  path: "/page/*",
  handler: async (c) => {
    const rest = c.req.path.replace(/^\/page\/?/, "");
    if (!rest) return c.notFound();
    return resolveAndRender(c, "page", rest, { redirectHome: true });
  },
};

/** `/post/*` — a content post. */
export const postRoute: Route = {
  path: "/post/*",
  handler: async (c) => {
    const rest = c.req.path.replace(/^\/post\/?/, "");
    if (!rest) return c.notFound();
    return resolveAndRender(c, "post", rest);
  },
};

/** `/entry/:type/*` — a generic content entry. */
export const genericEntryRoute: Route = {
  path: "/entry/:type/*",
  handler: async (c) => {
    const type = c.req.param("type") ?? "";
    const prefix = `/entry/${type}/`;
    const rest = c.req.path.startsWith(prefix) ? c.req.path.slice(prefix.length) : "";
    if (!type || !rest) return c.notFound();
    if (type === "page") {
      // always canonicalize page entries to /page/...
      const segments = pathSegments(rest);
      if (segments.length === 0) return c.notFound();
      const found = segments.length > 1
        ? await resolveEntryByPath(c.env, "page", segments)
        : await findEntryBySlug(c.env, "page", segments[0]!);
      if (!found) return c.notFound();
      const canonical = (await isHierarchicalUrls(c.env))
        ? hierarchicalEntryPath("page", await getEntryPath(c.env, found))
        : flatEntryPath("page", found.slug);
      return c.redirect(canonical, 301);
    }
    if (type === "post") {
      const segments = pathSegments(rest);
      if (segments.length === 0) return c.notFound();
      const found = segments.length > 1
        ? await resolveEntryByPath(c.env, "post", segments)
        : await findEntryBySlug(c.env, "post", segments[0]!);
      if (!found) return c.notFound();
      const canonical = (await isHierarchicalUrls(c.env))
        ? hierarchicalEntryPath("post", await getEntryPath(c.env, found))
        : flatEntryPath("post", found.slug);
      return c.redirect(canonical, 301);
    }
    return resolveAndRender(c, type, rest);
  },
};

/** Routes of the public content pages/entries. */
export const routes: readonly Route[] = [contentPageRoute, postRoute, genericEntryRoute];
