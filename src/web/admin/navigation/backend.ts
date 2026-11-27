import { and, asc, count, desc, eq, like, type SQL } from "drizzle-orm";
import { entry, menu, menuItem, term } from "../../../db/app-schema";
import { database } from "../../../db/client";
import { parseId } from "../../../lib/parse";
import { slugify as slugifyValue } from "../../../lib/slug";
import type { AppEnv } from "../../../types";

export type MenuRow = typeof menu.$inferSelect;
export type MenuItemRow = typeof menuItem.$inferSelect;
export type EntryRef = { id: number; type: string; title: string; slug: string };
export type TermRef = { id: number; name: string; slug: string; taxonomyId: number };

export interface MenuInput {
  slug: string;
  name: string;
  description: string;
}

export interface MenuItemInput {
  menuId: number;
  parentId: number | null;
  label: string;
  type: string;
  url: string;
  entryType: string | null;
  entryId: number | null;
  termId: number | null;
  weight: number;
  newTab: boolean;
}

export function idOf(value: string | undefined): number | null {
  return parseId(value);
}

export function slugify(value: string): string {
  return slugifyValue(value, "menu");
}

export interface MenuListQuery {
  q?: string;
  slug?: string;
  sortField?: "id" | "name" | "slug";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryMenus(
  env: AppEnv["Bindings"],
  query: MenuListQuery,
): Promise<{ rows: MenuRow[]; total: number }> {
  const db = database(env);
  const filters: SQL[] = [];
  if (query.q) filters.push(like(menu.name, `%${query.q.slice(0, 100)}%`));
  if (query.slug) filters.push(eq(menu.slug, query.slug));
  const where = filters.length ? and(...filters) : undefined;
  const col = query.sortField === "slug" ? menu.slug : query.sortField === "id" ? menu.id : menu.name;
  const orderBy = query.sortOrder === "DESC" ? desc(col) : asc(col);
  const [rows, totalRows] = await Promise.all([
    db.select().from(menu).where(where).orderBy(orderBy).limit(query.limit).offset(query.offset),
    db.select({ value: count() }).from(menu).where(where),
  ]);
  return { rows, total: Number(totalRows[0]?.value ?? 0) };
}

export async function listMenus(env: AppEnv["Bindings"]): Promise<MenuRow[]> {
  return database(env).select().from(menu).orderBy(asc(menu.name));
}

export async function findMenu(env: AppEnv["Bindings"], id: number): Promise<MenuRow | null> {
  return (await database(env).select().from(menu).where(eq(menu.id, id)).limit(1))[0] ?? null;
}

export async function findMenuBySlug(env: AppEnv["Bindings"], slug: string): Promise<MenuRow | null> {
  return (await database(env).select().from(menu).where(eq(menu.slug, slug)).limit(1))[0] ?? null;
}

export async function createMenu(env: AppEnv["Bindings"], input: MenuInput): Promise<MenuRow | null> {
  try {
    const rows = await database(env).insert(menu).values(input).returning();
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function updateMenu(env: AppEnv["Bindings"], id: number, input: MenuInput): Promise<MenuRow | null> {
  try {
    const rows = await database(env).update(menu).set(input).where(eq(menu.id, id)).returning();
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function deleteMenu(env: AppEnv["Bindings"], id: number): Promise<boolean> {
  const db = database(env);
  await db.delete(menuItem).where(eq(menuItem.menuId, id));
  const rows = await db.delete(menu).where(eq(menu.id, id)).returning();
  return rows.length > 0;
}

export function orderMenuItems(items: readonly MenuItemRow[]): MenuItemRow[] {
  const byParent = new Map<number | null, MenuItemRow[]>();
  for (const item of items) {
    const parentKey = item.parentId ?? null;
    const list = byParent.get(parentKey) ?? [];
    list.push(item);
    byParent.set(parentKey, list);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.weight - b.weight || a.id - b.id);
  }
  const ordered: MenuItemRow[] = [];
  const seen = new Set<number>();
  const walk = (parentId: number | null) => {
    for (const item of byParent.get(parentId) ?? []) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      ordered.push(item);
      walk(item.id);
    }
  };
  walk(null);
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      ordered.push(item);
    }
  }
  return ordered;
}

export async function listMenuItems(env: AppEnv["Bindings"], menuId: number): Promise<MenuItemRow[]> {
  const rows = await database(env)
    .select()
    .from(menuItem)
    .where(eq(menuItem.menuId, menuId))
    .orderBy(asc(menuItem.weight), asc(menuItem.id));
  return orderMenuItems(rows);
}

export interface MenuItemListQuery {
  menuId?: number;
  parentId?: number;
  sortField?: "id" | "label" | "weight" | "menuId" | "parentId";
  sortOrder?: "ASC" | "DESC";
  offset: number;
  limit: number;
}

export async function queryMenuItems(
  env: AppEnv["Bindings"],
  query: MenuItemListQuery,
): Promise<{ rows: MenuItemRow[]; total: number }> {
  if (query.menuId != null) {
    const rows = await listMenuItems(env, query.menuId);
    return { rows, total: rows.length };
  }
  const db = database(env);
  const filters: SQL[] = [];
  if (query.parentId != null) filters.push(eq(menuItem.parentId, query.parentId));
  const where = filters.length ? and(...filters) : undefined;
  const col =
    query.sortField === "label" ? menuItem.label :
    query.sortField === "id" ? menuItem.id :
    query.sortField === "menuId" ? menuItem.menuId :
    query.sortField === "parentId" ? menuItem.parentId :
    menuItem.weight;
  const orderBy = query.sortOrder === "DESC" ? desc(col) : asc(col);
  const [rows, totalRows] = await Promise.all([
    db.select().from(menuItem).where(where).orderBy(orderBy, asc(menuItem.id)).limit(query.limit).offset(query.offset),
    db.select({ value: count() }).from(menuItem).where(where),
  ]);
  return { rows: orderMenuItems(rows), total: Number(totalRows[0]?.value ?? 0) };
}

export async function findMenuItem(env: AppEnv["Bindings"], id: number): Promise<MenuItemRow | null> {
  return (await database(env).select().from(menuItem).where(eq(menuItem.id, id)).limit(1))[0] ?? null;
}

export async function createMenuItem(env: AppEnv["Bindings"], input: MenuItemInput): Promise<MenuItemRow | null> {
  const rows = await database(env).insert(menuItem).values(input).returning();
  return rows[0] ?? null;
}

export async function updateMenuItem(env: AppEnv["Bindings"], id: number, input: Omit<MenuItemInput, "menuId">): Promise<MenuItemRow | null> {
  const rows = await database(env).update(menuItem).set(input).where(eq(menuItem.id, id)).returning();
  return rows[0] ?? null;
}

export async function deleteMenuItem(env: AppEnv["Bindings"], id: number): Promise<boolean> {
  await database(env).update(menuItem).set({ parentId: null }).where(eq(menuItem.parentId, id));
  const rows = await database(env).delete(menuItem).where(eq(menuItem.id, id)).returning();
  return rows.length > 0;
}

export async function listEntriesRef(env: AppEnv["Bindings"], type?: string): Promise<EntryRef[]> {
  const db = database(env);
  const where = type ? eq(entry.type, type) : undefined;
  return db.select({ id: entry.id, type: entry.type, title: entry.title, slug: entry.slug }).from(entry).where(where).orderBy(asc(entry.title));
}

export async function listTermsRef(env: AppEnv["Bindings"]): Promise<TermRef[]> {
  return database(env).select({ id: term.id, name: term.name, slug: term.slug, taxonomyId: term.taxonomyId }).from(term).orderBy(asc(term.name));
}
