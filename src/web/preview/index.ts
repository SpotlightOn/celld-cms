import { editorAccess, isAdmin } from "../../lib/auth/access";
import { currentSession } from "../../lib/auth/context";
import { useResponsiveImages } from "../../lib/image-presets";
import { loadSiteShell } from "../../lib/site-menus";
import { findEntry, entryId } from "../admin/entries/backend";
import { renderContentPage } from "../pages/view";
import type { Route } from "../route";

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

export const previewRoute: Route = {
  path: "/preview/:type/:id",
  access: editorAccess,
  handler: async (c) => {
    const type = String(c.req.param("type") ?? "").trim();
    const id = entryId(c.req.param("id"));
    if (!type || id == null) return c.notFound();

    const session = currentSession(c);
    const found = await findEntry(c.env, type, id, { id: session.user.id, isAdmin: isAdmin(session.user) });
    if (!found) return c.notFound();

    const menus = await loadSiteShell(c.env);
    const origin = new URL(c.req.url).origin;
    const notice = found.published ? "Preview mode." : "Preview of unpublished content.";
    return c.html(
      await renderContentPage(
        c.req.path,
        session,
        { id: found.id, title: found.title, content: parseBody(found.data), authorId: found.authorId ?? null, type: found.type },
        {
          site: menus,
          responsiveImages: useResponsiveImages(c.env),
          env: c.env,
          page: Number(c.req.query("page")) || 1,
          canonical: `${origin}/preview/${encodeURIComponent(type)}/${id}`,
          robots: "noindex,nofollow",
          notice,
        },
      ),
    );
  },
};

export const routes: readonly Route[] = [previewRoute];
