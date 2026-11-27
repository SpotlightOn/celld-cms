import { editorAccess } from "../../../lib/auth/access";
import type { Route } from "../../route";
import { deleteMedia, findMedia, parseTermIds, queryMedia, uploadMedia, updateMedia } from "../../admin/media/backend";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

export const mediaApi: Route[] = [
  {
    path: "/api/media",
    access: editorAccess,
    handler: async (c) => {
      const filter = readFilter(c.req.query("filter"));
      const { field, order } = readSort(c.req.query("sort"), ["id", "filename", "uploadedAt", "size"], "uploadedAt");
      const { offset, limit } = readRange(c.req.query("range"));
      const ids = Array.isArray(filter.id) ? filter.id.map(String) : undefined;
      const { rows, total } = await queryMedia(c.env, {
        ids,
        q: filter.q ? String(filter.q) : undefined,
        termIds: parseTermIds(filter.termId ?? filter.termIds),
        sortField: field as "id" | "filename" | "uploadedAt" | "size",
        sortOrder: order,
        offset,
        limit,
      });
      return dataResponse(rows, { total, offset, resource: "media" });
    },
  },
  {
    path: "/api/media/:id",
    access: editorAccess,
    handler: async (c) => {
      const row = await findMedia(c.env, c.req.param("id") ?? "");
      if (!row) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/media",
    method: "POST",
    access: editorAccess,
    handler: async (c) => {
      const body = await c.req.parseBody();
      const file = body.file;
      if (!(file instanceof File) || file.size === 0) {
        return Response.json({ error: "No file received." }, { status: 400 });
      }
      const termIds = parseTermIds(body.termIds) ?? [];
      const stored = await uploadMedia(
        c.env,
        file,
        {
          alt: typeof body.alt === "string" ? body.alt : "",
          caption: typeof body.caption === "string" ? body.caption : "",
          credit: typeof body.credit === "string" ? body.credit : "",
          focalX: body.focalX,
          focalY: body.focalY,
        },
        termIds,
      );
      const row = await findMedia(c.env, stored.id);
      return dataResponse(row ?? stored);
    },
  },
  {
    path: "/api/media/:id",
    method: "PUT",
    access: editorAccess,
    handler: async (c) => {
      const id = c.req.param("id") ?? "";
      const data = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
      const updated = await updateMedia(c.env, id, {
        ...(data.alt !== undefined ? { alt: typeof data.alt === "string" ? data.alt : String(data.alt ?? "") } : {}),
        ...(data.caption !== undefined ? { caption: typeof data.caption === "string" ? data.caption : String(data.caption ?? "") } : {}),
        ...(data.credit !== undefined ? { credit: typeof data.credit === "string" ? data.credit : String(data.credit ?? "") } : {}),
        ...("focalX" in data || "focal_x" in data ? { focalX: data.focalX ?? data.focal_x } : {}),
        ...("focalY" in data || "focal_y" in data ? { focalY: data.focalY ?? data.focal_y } : {}),
        termIds: parseTermIds(data.termIds),
      });
      if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse(updated);
    },
  },
  {
    path: "/api/media/:id",
    method: "DELETE",
    access: editorAccess,
    handler: async (c) => {
      const id = c.req.param("id") ?? "";
      const ok = await deleteMedia(c.env, id);
      if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse({ id });
    },
  },
];
