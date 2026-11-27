import { editorAccess } from "../../../lib/auth/access";
import type { Route } from "../../route";
import { createMenu, deleteMenu, findMenu, idOf, queryMenus, slugify, updateMenu } from "../../admin/navigation/backend";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

function input(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = String(b.name ?? "").trim();
  return {
    name,
    slug: String(b.slug ?? "").trim() || slugify(name),
    description: String(b.description ?? ""),
  };
}

export const menusApi: Route[] = [
  {
    path: "/api/menus",
    access: editorAccess,
    handler: async (c) => {
      const filter = readFilter(c.req.query("filter"));
      const { field, order } = readSort(c.req.query("sort"), ["id", "name", "slug"], "name");
      const { offset, limit } = readRange(c.req.query("range"));
      const { rows, total } = await queryMenus(c.env, {
        q: filter.q ? String(filter.q) : undefined,
        slug: filter.slug ? String(filter.slug) : undefined,
        sortField: field as "id" | "name" | "slug",
        sortOrder: order,
        offset,
        limit,
      });
      return dataResponse(rows, { total, offset, resource: "menus" });
    },
  },
  {
    path: "/api/menus/:id",
    access: editorAccess,
    handler: async (c) => {
      const row = await findMenu(c.env, idOf(c.req.param("id")) ?? 0);
      if (!row) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/menus",
    method: "POST",
    access: editorAccess,
    handler: async (c) => {
      const row = await createMenu(c.env, input(await c.req.json().catch(() => ({}))));
      if (!row) return Response.json({ error: "Slug already exists" }, { status: 409 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/menus/:id",
    method: "PUT",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const existing = await findMenu(c.env, id);
      if (!existing) return Response.json({ error: "Not found" }, { status: 404 });
      const row = await updateMenu(c.env, id, input(await c.req.json().catch(() => ({}))));
      if (!row) return Response.json({ error: "Slug already exists" }, { status: 409 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/menus/:id",
    method: "DELETE",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const ok = await deleteMenu(c.env, id);
      if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse({ id });
    },
  },
];
