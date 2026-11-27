import { eq, like, or, type SQL } from "drizzle-orm";
import { entry } from "../../../db/app-schema";
import { editorAccess, isAdmin } from "../../../lib/auth/access";
import { currentSession } from "../../../lib/auth/context";
import type { Route } from "../../route";
import {
  createPage,
  deletePage,
  findPage,
  listPagesForTree,
  pageId,
  queryPages,
  readPageDate,
  slugify,
  updatePage,
  type PageActor,
  type PageInput,
} from "../../admin/pages/backend";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

function actorOf(c: { get: (k: "session") => any }): PageActor {
  const user = currentSession(c as any).user;
  return { id: user.id, isAdmin: isAdmin(user) };
}

function readFilters(value: string | undefined): SQL[] {
  const parsed = readFilter(value);
  const filters: SQL[] = [];
  for (const [field, wanted] of Object.entries(parsed)) {
    if (field === "q") {
      const q = `%${String(wanted).slice(0, 200)}%`;
      const cond = or(like(entry.title, q), like(entry.slug, q));
      if (cond) filters.push(cond);
    }
    if (field === "title") filters.push(like(entry.title, `%${String(wanted).slice(0, 200)}%`));
    if (field === "slug") filters.push(eq(entry.slug, String(wanted).slice(0, 200)));
    if (field === "published") filters.push(eq(entry.published, wanted === true || wanted === "true"));
    if (field === "parentId") {
      const pid = Number(wanted);
      if (Number.isSafeInteger(pid)) filters.push(eq(entry.parentId, pid));
    }
  }
  return filters;
}

function parseTermIds(value: unknown): number[] | undefined {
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

function parseParentId(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "" || value === "null") return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function readBool(value: unknown): boolean | undefined {
  if (value === undefined) return undefined;
  if (value === true || value === "true" || value === 1 || value === "1") return true;
  if (value === false || value === "false" || value === 0 || value === "0") return false;
  return undefined;
}

function readInput(body: unknown): PageInput {
  const data = (body ?? {}) as Record<string, unknown>;
  const title = String(data.title ?? "").trim().slice(0, 200);
  const slugRaw = String(data.slug ?? "").trim().slice(0, 200);
  const thumbnailRaw = data.thumbnailId ?? data.thumbnail_id;
  const thumbnailId = typeof thumbnailRaw === "string" && thumbnailRaw.trim() ? thumbnailRaw.trim() : null;
  const ogImageRaw = data.ogImageId ?? data.og_image_id;
  const ogImageId = typeof ogImageRaw === "string" && ogImageRaw.trim() ? ogImageRaw.trim() : null;
  const parentIdRaw = "parentId" in data ? data.parentId : ("parent_id" in data ? data.parent_id : undefined);
  const weightRaw = data.weight !== undefined && data.weight !== null && data.weight !== "" ? Number(data.weight) : undefined;
  const weight = weightRaw !== undefined && Number.isFinite(weightRaw) ? Math.max(-100000, Math.min(100000, Math.trunc(weightRaw))) : undefined;
  const excerpt = data.excerpt !== undefined ? String(data.excerpt ?? "").slice(0, 500) : undefined;
  const metaRaw = data.metaDescription ?? data.meta_description;
  const metaDescription = metaRaw !== undefined ? String(metaRaw ?? "").slice(0, 320) : undefined;
  const noindex = readBool(data.noindex);
  const publishRaw = "publishAt" in data ? data.publishAt : ("publish_at" in data ? data.publish_at : undefined);
  const publishAt = publishRaw === null || publishRaw === "" ? null : (publishRaw === undefined ? undefined : (readPageDate(publishRaw) ?? null));
  return {
    title,
    slug: slugify(slugRaw || title),
    content: String(data.content ?? ""),
    published: data.published === true || data.published === "true",
    thumbnailId,
    parentId: parseParentId(parentIdRaw),
    weight,
    ...(excerpt !== undefined ? { excerpt } : {}),
    ...(metaDescription !== undefined ? { metaDescription } : {}),
    ...(noindex !== undefined ? { noindex } : {}),
    ...(publishRaw !== undefined || "publishAt" in data || "publish_at" in data ? { publishAt } : {}),
    ...("ogImageId" in data || "og_image_id" in data ? { ogImageId } : {}),
    termIds: parseTermIds(data.termIds ?? data.term_ids),
    createdAt: readPageDate(data.createdAt),
    modifiedAt: readPageDate(data.modifiedAt),
  } as PageInput;
}

function saveError(result: { ok: false; reason: string }): Response {
  if (result.reason === "slug-taken") return Response.json({ error: "That slug belongs to another page." }, { status: 409 });
  if (result.reason === "invalid-parent") return Response.json({ error: "Invalid parent page." }, { status: 400 });
  if (result.reason === "cycle") return Response.json({ error: "Parent selection would create a cycle." }, { status: 400 });
  return Response.json({ error: "Could not save page." }, { status: 400 });
}

/** `GET /api/pages` — the pages of the CMS. */
export const pagesApiListRoute: Route = {
  path: "/api/pages",
  access: editorAccess,
  handler: async (c) => {
    const actor = actorOf(c);
    const filter = readFilter(c.req.query("filter"));
    if (filter.tree === true || filter.tree === "true" || String(filter.tree ?? "") === "1") {
      const rows = await listPagesForTree(c.env, actor);
      return dataResponse(rows, { total: rows.length, offset: 0, resource: "pages" });
    }
    const { offset, limit } = readRange(c.req.query("range"));
    const { field, order } = readSort(c.req.query("sort"), ["title", "slug", "createdAt", "modifiedAt", "weight", "id"], "modifiedAt");
    const { rows, total } = await queryPages(c.env, actor, {
      filters: readFilters(c.req.query("filter")),
      sortField: field as "title" | "slug" | "createdAt" | "modifiedAt" | "weight" | "id",
      sortOrder: order,
      offset,
      limit,
    });
    return dataResponse(rows, { total, offset, resource: "pages" });
  },
};

/** `GET /api/pages/:id` — one page. */
export const pagesApiGetRoute: Route = {
  path: "/api/pages/:id",
  access: editorAccess,
  handler: async (c) => {
    const actor = actorOf(c);
    const found = await findPage(c.env, pageId(c.req.param("id")) ?? 0, actor);
    if (!found) return Response.json({ error: "Page not found." }, { status: 404 });
    return Response.json(found);
  },
};

/** `POST /api/pages` — creates a page. */
export const pagesApiCreateRoute: Route = {
  path: "/api/pages",
  method: "POST",
  access: editorAccess,
  handler: async (c) => {
    const actor = actorOf(c);
    const result = await createPage(c.env, readInput(await c.req.json().catch(() => ({}))), actor.id);
    if (!result.ok) return saveError(result);
    return Response.json(result.page);
  },
};

/** `PUT /api/pages/:id` — updates a page. */
export const pagesApiUpdateRoute: Route = {
  path: "/api/pages/:id",
  method: "PUT",
  access: editorAccess,
  handler: async (c) => {
    const actor = actorOf(c);
    const id = pageId(c.req.param("id")) ?? 0;
    const existing = await findPage(c.env, id, actor);
    if (!existing) return Response.json({ error: "Page not found." }, { status: 404 });
    const result = await updatePage(c.env, id, readInput(await c.req.json().catch(() => ({}))), actor);
    if (!result.ok) return saveError(result);
    return Response.json(result.page);
  },
};

/** `DELETE /api/pages/:id` — deletes a page. */
export const pagesApiDeleteRoute: Route = {
  path: "/api/pages/:id",
  method: "DELETE",
  access: editorAccess,
  handler: async (c) => {
    const actor = actorOf(c);
    const id = pageId(c.req.param("id")) ?? 0;
    const deleted = await deletePage(c.env, id, actor);
    if (!deleted) return Response.json({ error: "Page not found." }, { status: 404 });
    return Response.json({ id });
  },
};
