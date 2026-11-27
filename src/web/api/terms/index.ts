import { editorAccess } from "../../../lib/auth/access";
import type { Route } from "../../route";
import { createTerm, deleteTerm, findTerm, idOf, queryTerms, slugify, updateTerm } from "../../admin/taxonomy/backend";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

function input(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = String(b.name ?? "").trim();
  const taxonomyId = Number(b.taxonomyId ?? b.taxonomy_id ?? 0);
  const parentRaw = b.parentId ?? b.parent_id;
  const parentId = parentRaw == null || parentRaw === "" ? null : Number(parentRaw);
  return {
    taxonomyId,
    name,
    slug: String(b.slug ?? "").trim() || slugify(name),
    description: String(b.description ?? ""),
    parentId: Number.isSafeInteger(parentId) ? parentId : null,
    weight: Number.isFinite(Number(b.weight)) ? Number(b.weight) : 0,
  };
}

export const termsApi: Route[] = [
  {
    path: "/api/terms",
    access: editorAccess,
    handler: async (c) => {
      const filter = readFilter(c.req.query("filter"));
      const taxonomyIdRaw = filter.taxonomyId ?? filter.taxonomy_id;
      const taxonomyId = taxonomyIdRaw != null && taxonomyIdRaw !== "" ? Number(taxonomyIdRaw) : undefined;
      const { field, order } = readSort(c.req.query("sort"), ["id", "name", "slug", "weight", "taxonomyId"], "weight");
      const { offset, limit } = readRange(c.req.query("range"));
      const { rows, total } = await queryTerms(c.env, {
        taxonomyId: Number.isSafeInteger(taxonomyId) ? taxonomyId : undefined,
        q: filter.q ? String(filter.q) : undefined,
        sortField: field as "id" | "name" | "slug" | "weight" | "taxonomyId",
        sortOrder: order,
        offset,
        limit,
      });
      return dataResponse(rows, { total, offset, resource: "terms" });
    },
  },
  {
    path: "/api/terms/:id",
    access: editorAccess,
    handler: async (c) => {
      const row = await findTerm(c.env, idOf(c.req.param("id")) ?? 0);
      if (!row) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/terms",
    method: "POST",
    access: editorAccess,
    handler: async (c) => {
      const result = await createTerm(c.env, input(await c.req.json().catch(() => ({}))));
      if (!result.ok) return Response.json({ error: "Slug already exists" }, { status: 409 });
      return dataResponse(result.row);
    },
  },
  {
    path: "/api/terms/:id",
    method: "PUT",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const existing = await findTerm(c.env, id);
      if (!existing) return Response.json({ error: "Not found" }, { status: 404 });
      const data = input(await c.req.json().catch(() => ({})));
      const result = await updateTerm(c.env, id, {
        slug: data.slug,
        name: data.name,
        description: data.description,
        parentId: data.parentId,
        weight: data.weight,
      });
      if (!result.ok) return Response.json({ error: "Slug already exists" }, { status: 409 });
      return dataResponse(result.row);
    },
  },
  {
    path: "/api/terms/:id",
    method: "DELETE",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const ok = await deleteTerm(c.env, id);
      if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse({ id });
    },
  },
];
