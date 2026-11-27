import { and, eq } from "drizzle-orm";
import { entry } from "../../db/app-schema";
import { database } from "../../db/client";
import { sessionOf } from "../../lib/auth/context";
import { loadSiteShell } from "../../lib/site-menus";
import { checkRateLimit, contactRateLimitKey } from "../../lib/rate-limit";
import { useResponsiveImages } from "../../lib/image-presets";
import type { Route } from "../route";
import type { AppEnv } from "../../types";
import { renderContentPage } from "../pages/view";
import { submitContact } from "./backend";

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

import { isPublicEntry } from "../admin/entries/backend";

async function findContactPage(env: AppEnv["Bindings"]) {
  const db = database(env);
  const found = (await db.select().from(entry).where(and(eq(entry.type, "page"), eq(entry.slug, "contact"))).limit(1))[0] ?? null;
  if (!found) return null;
  return { id: found.id, title: found.title, content: parseBody(found.data), authorId: found.authorId, published: found.published, publishAt: (found as any).publishAt, noindex: (found as any).noindex, excerpt: (found as any).excerpt, metaDescription: (found as any).metaDescription, thumbnailId: found.thumbnailId, ogImageId: (found as any).ogImageId, type: found.type };
}

async function renderContactCmsPage(
  c: { env: AppEnv["Bindings"]; req: { path: string } },
  options: { sent?: boolean; error?: string },
) {
  const [menus, cmsPage] = await Promise.all([loadSiteShell(c.env), findContactPage(c.env)]);
  if (!cmsPage || !isPublicEntry(cmsPage as any)) return null;
  const siteKey = c.env.TURNSTILE_SITE_KEY;
  return renderContentPage(c.req.path, sessionOf(c as any), cmsPage as any, {
    site: menus,
    responsiveImages: useResponsiveImages(c.env),
    env: c.env,
    contactForm: { siteKey, ...options },
    robots: (cmsPage as any).noindex ? "noindex,nofollow" : undefined,
    description: String((cmsPage as any).metaDescription ?? "") || String((cmsPage as any).excerpt ?? "") || undefined,
  });
}

/** `/contact` — renders the published CMS page "contact". */
export const contactRoute: Route = {
  path: "/contact",
  handler: async (c) => {
    const html = await renderContactCmsPage(c, { sent: c.req.query("sent") === "1" });
    if (!html) return c.notFound();
    return c.html(html);
  },
};

/** `/contact` — processes the contact form submission. */
export const contactSubmitRoute: Route = {
  path: "/contact",
  method: "POST",
  handler: async (c) => {
    const cmsPage = await findContactPage(c.env);
    if (!cmsPage || !isPublicEntry(cmsPage as any)) return c.notFound();

    const rate = await checkRateLimit(c.env, contactRateLimitKey(c.req.header("cf-connecting-ip")), {
      limit: 5,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      const html = await renderContactCmsPage(c, { error: "Too many requests. Please try again later." });
      if (!html) return c.notFound();
      return c.html(html, 429, { "Retry-After": String(rate.retryAfter) });
    }

    const form = await c.req.parseBody();
    const result = await submitContact(
      c.env,
      {
        name: String(form.name ?? "").trim(),
        email: String(form.email ?? "").trim(),
        message: String(form.message ?? "").trim(),
      },
      String(form["cf-turnstile-response"] ?? ""),
      c.req.header("cf-connecting-ip"),
    );

    if (result === "sent") {
      return c.redirect("/contact?sent=1", 303);
    }

    const error =
      result === "invalid" ? "Please provide a valid name, email, and message." :
      result === "not-configured" ? "The contact form is not configured." :
      "The check of the form did not pass. Please try again.";
    const status = result === "not-configured" ? 500 : 400;
    const html = await renderContactCmsPage(c, { error });
    if (!html) return c.notFound();
    return c.html(html, status);
  },
};

/** Routes of the contact area. */
export const routes: readonly Route[] = [contactRoute, contactSubmitRoute];
