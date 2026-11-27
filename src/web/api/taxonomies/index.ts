import { editorAccess } from "../../../lib/auth/access";
import type { Route } from "../../route";
import {
  createTaxonomy,
  deleteTaxonomy,
  findTaxonomy,
  idOf,
  normalizeEntityTypes,
  queryTaxonomies,
  slugify,
  updateTaxonomy,
} from "../../admin/taxonomy/backend";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

function input(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = String(b.name ?? "").trim();
  return {
    name,
    slug: String(b.slug ?? "").trim() || slugify(name),
    entityTypes: normalizeEntityTypes(String(b.entityTypes ?? b.entity_types ?? "page")),
    description: String(b.description ?? ""),
  };
}

export const taxonomiesApi: Route[] = [
  {
    path: "/api/taxonomies",
    access: editorAccess,
    handler: async (c) => {
      const filter = readFilter(c.req.query("filter"));
      const { field, order } = readSort(c.req.query("sort"), ["id", "name", "slug"], "name");
      const { offset, limit } = readRange(c.req.query("range"));
      const { rows, total } = await queryTaxonomies(c.env, {
        q: filter.q ? String(filter.q) : undefined,
        slug: filter.slug ? String(filter.slug) : undefined,
        sortField: field as "id" | "name" | "slug",
        sortOrder: order,
        offset,
        limit,
      });
      return dataResponse(rows, { total, offset, resource: "taxonomies" });
    },
  },
  {
    path: "/api/taxonomies/:id",
    access: editorAccess,
    handler: async (c) => {
      const row = await findTaxonomy(c.env, idOf(c.req.param("id")) ?? 0);
      if (!row) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/taxonomies",
    method: "POST",
    access: editorAccess,
    handler: async (c) => {
      const result = await createTaxonomy(c.env, input(await c.req.json().catch(() => ({}))));
      if (!result.ok) return Response.json({ error: "Slug already exists" }, { status: 409 });
      return dataResponse(result.row);
    },
  },
  {
    path: "/api/taxonomies/:id",
    method: "PUT",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const existing = await findTaxonomy(c.env, id);
      if (!existing) return Response.json({ error: "Not found" }, { status: 404 });
      const result = await updateTaxonomy(c.env, id, input(await c.req.json().catch(() => ({}))));
      if (!result.ok) return Response.json({ error: "Slug already exists" }, { status: 409 });
      return dataResponse(result.row);
    },
  },
  {
    path: "/api/taxonomies/:id",
    method: "DELETE",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const ok = await deleteTaxonomy(c.env, id);
      if (ok === "protected") return Response.json({ error: "This taxonomy cannot be deleted" }, { status: 400 });
      if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse({ id });
    },
  },
];
