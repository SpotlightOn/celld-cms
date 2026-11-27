import { and, eq } from "drizzle-orm";
import { entry } from "../../db/app-schema";
import { database } from "../../db/client";
import { sessionOf } from "../../lib/auth/context";
import { useResponsiveImages } from "../../lib/image-presets";
import { getSettings } from "../../lib/settings";
import { isPublicEntry } from "../admin/entries/backend";
import type { Route } from "../route";
import { loadSiteShell } from "../../lib/site-menus";
import { homeSlugFromSetting } from "../pages/index";
import { renderContentPage } from "../pages/view";
import { renderHome } from "./view";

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

/** `/` — home page (configured CMS page) or fallback. */
export const homeRoute: Route = {
  path: "/",
  handler: async (c) => {
    const settings = await getSettings(c.env);
    const slug = homeSlugFromSetting(settings.home);
    if (slug) {
      const db = database(c.env);
      const found = (await db.select().from(entry).where(and(eq(entry.type, "page"), eq(entry.slug, slug))).limit(1))[0] ?? null;
      if (found && isPublicEntry(found as any)) {
        const menus = await loadSiteShell(c.env);
        const origin = new URL(c.req.url).origin;
        return c.html(
          await renderContentPage("/", sessionOf(c), { id: found.id, title: found.title, content: parseBody(found.data), authorId: found.authorId, type: found.type }, {
            site: menus,
            responsiveImages: useResponsiveImages(c.env),
            env: c.env,
            canonical: `${origin}/`,
            robots: (found as any).noindex ? "noindex,nofollow" : undefined,
            description: String((found as any).metaDescription ?? "") || String((found as any).excerpt ?? "") || undefined,
            ogImageId: (found as any).ogImageId ?? found.thumbnailId ?? null,
            createdAt: found.createdAt,
            modifiedAt: found.modifiedAt,
          }),
        );
      }
    }
    const menus = await loadSiteShell(c.env);
    const origin = new URL(c.req.url).origin;
    return c.html(renderHome(c.req.path, sessionOf(c), menus, `${origin}/`));
  },
};

/** Routes of the home area. */
export const routes: readonly Route[] = [homeRoute];
