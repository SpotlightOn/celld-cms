import { editorAccess } from "../../../lib/auth/access";
import type { Route } from "../../route";
import {
  createMenuItem,
  deleteMenuItem,
  findMenuItem,
  idOf,
  queryMenuItems,
  updateMenuItem,
} from "../../admin/navigation/backend";
import { dataResponse, readFilter, readRange, readSort } from "../ra";

function input(body: unknown) {
  const b = (body ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (v == null || v === "" ? null : (Number.isSafeInteger(Number(v)) ? Number(v) : null));
  const str = (v: unknown) => {
    if (v == null) return null;
    const s = String(v).trim();
    return s ? s : null;
  };
  const type = String(b.type ?? "custom");
  // backward compat: "page" items map to entry refs
  const legacyPageId = num(b.pageId ?? b.page_id);
  const entryType = str(b.entryType ?? b.entry_type) ?? (type === "page" || legacyPageId != null ? "page" : null);
  const entryId = num(b.entryId ?? b.entry_id) ?? (type === "page" ? legacyPageId : legacyPageId);
  const normalizedType = type === "page" ? "entry" : type;
  return {
    menuId: Number(b.menuId ?? b.menu_id ?? 0),
    parentId: num(b.parentId ?? b.parent_id),
    label: String(b.label ?? "").trim(),
    type: normalizedType,
    url: String(b.url ?? ""),
    entryType: normalizedType === "entry" ? entryType : null,
    entryId: normalizedType === "entry" ? entryId : null,
    termId: num(b.termId ?? b.term_id),
    weight: Number.isFinite(Number(b.weight)) ? Number(b.weight) : 0,
    newTab: b.newTab === true || b.new_tab === true,
  };
}

export const menuItemsApi: Route[] = [
  {
    path: "/api/menu-items",
    access: editorAccess,
    handler: async (c) => {
      const filter = readFilter(c.req.query("filter"));
      const menuIdRaw = filter.menuId ?? filter.menu_id;
      const menuId = menuIdRaw != null && menuIdRaw !== "" ? Number(menuIdRaw) : undefined;
      const parentId = filter.parentId != null && filter.parentId !== "" ? Number(filter.parentId) : undefined;
      const { field, order } = readSort(c.req.query("sort"), ["id", "label", "weight", "menuId", "parentId"], "weight");
      const { offset, limit } = readRange(c.req.query("range"));
      const { rows, total } = await queryMenuItems(c.env, {
        menuId: Number.isSafeInteger(menuId) ? menuId : undefined,
        parentId: Number.isSafeInteger(parentId) ? parentId : undefined,
        sortField: field as "id" | "label" | "weight" | "menuId" | "parentId",
        sortOrder: order,
        offset,
        limit,
      });
      return dataResponse(rows, { total, offset: Number.isSafeInteger(menuId) ? 0 : offset, resource: "menu-items" });
    },
  },
  {
    path: "/api/menu-items/:id",
    access: editorAccess,
    handler: async (c) => {
      const row = await findMenuItem(c.env, idOf(c.req.param("id")) ?? 0);
      if (!row) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/menu-items",
    method: "POST",
    access: editorAccess,
    handler: async (c) => {
      const row = await createMenuItem(c.env, input(await c.req.json().catch(() => ({}))));
      if (!row) return Response.json({ error: "Could not create item" }, { status: 400 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/menu-items/:id",
    method: "PUT",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const existing = await findMenuItem(c.env, id);
      if (!existing) return Response.json({ error: "Not found" }, { status: 404 });
      const data = input(await c.req.json().catch(() => ({})));
      const row = await updateMenuItem(c.env, id, {
        parentId: data.parentId,
        label: data.label,
        type: data.type,
        url: data.url,
        entryType: data.entryType,
        entryId: data.entryId,
        termId: data.termId,
        weight: data.weight,
        newTab: data.newTab,
      });
      if (!row) return Response.json({ error: "Could not update item" }, { status: 400 });
      return dataResponse(row);
    },
  },
  {
    path: "/api/menu-items/:id",
    method: "DELETE",
    access: editorAccess,
    handler: async (c) => {
      const id = idOf(c.req.param("id")) ?? 0;
      const ok = await deleteMenuItem(c.env, id);
      if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
      return dataResponse({ id });
    },
  },
];
