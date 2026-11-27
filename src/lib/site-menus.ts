/**
 * Site menu loading for the public shell.
 *
 * Resolves admin-managed menus into navigation trees used by the layout.
 */

import { asc, eq, inArray } from "drizzle-orm";
import type { SiteShell } from "../layout/default";
import type { NavItem } from "../components/navigation";
import { entry, menu, menuItem, term } from "../db/app-schema";
import { database } from "../db/client";
import { canonicalEntryPath } from "./entry-urls";
import { getSettings } from "./settings";
import type { AppEnv } from "../types";

export type { SiteShell };

type MenuItemRow = typeof menuItem.$inferSelect;
type EntryRef = { id: number; type: string; slug: string; title: string; parentId: number | null };
type TermRef = { id: number; name: string; slug: string; taxonomyId: number };

export function resolveItemHref(
  item: Pick<MenuItemRow, "type" | "url" | "entryType" | "entryId" | "termId">,
  entryHrefs: Map<string, string>,
  terms: Map<number, TermRef>,
): string {
  if (item.type === "entry" && item.entryType && item.entryId != null) {
    return entryHrefs.get(`${item.entryType}:${item.entryId}`) ?? "#";
  }
  if (item.type === "term" && item.termId != null) {
    const t = terms.get(item.termId);
    return t ? `/taxonomy/term/${t.id}` : "#";
  }
  return item.url || "#";
}

async function findMenuBySlug(env: AppEnv["Bindings"], slug: string) {
  return (await database(env).select().from(menu).where(eq(menu.slug, slug)).limit(1))[0] ?? null;
}

async function listMenuItems(env: AppEnv["Bindings"], menuId: number): Promise<MenuItemRow[]> {
  return database(env)
    .select()
    .from(menuItem)
    .where(eq(menuItem.menuId, menuId))
    .orderBy(asc(menuItem.weight), asc(menuItem.id));
}

async function listEntriesRef(env: AppEnv["Bindings"], idsByType: Map<string, number[]>): Promise<EntryRef[]> {
  const refs: EntryRef[] = [];
  const db = database(env);
  for (const [type, ids] of idsByType.entries()) {
    const unique = [...new Set(ids)].filter(Number.isSafeInteger);
    if (unique.length === 0) continue;
    const rows = await db
      .select({ id: entry.id, type: entry.type, slug: entry.slug, title: entry.title, parentId: entry.parentId })
      .from(entry)
      .where(inArray(entry.id, unique));
    for (const row of rows) {
      if (row.type === type) refs.push({ ...row, parentId: row.parentId ?? null });
    }
  }
  return refs;
}

async function listTermsRef(env: AppEnv["Bindings"]): Promise<TermRef[]> {
  return database(env)
    .select({ id: term.id, name: term.name, slug: term.slug, taxonomyId: term.taxonomyId })
    .from(term)
    .orderBy(asc(term.name));
}

/** Resolved menu items of a menu by slug, as a tree in order. */
export async function getMenuItemsBySlug(env: AppEnv["Bindings"], slug: string): Promise<NavItem[]> {
  const m = await findMenuBySlug(env, slug);
  if (!m) return [];
  const items = await listMenuItems(env, m.id);

  const entryIdsByType = new Map<string, number[]>();
  for (const item of items) {
    if (item.type === "entry" && item.entryType && item.entryId != null) {
      const list = entryIdsByType.get(item.entryType) ?? [];
      list.push(item.entryId);
      entryIdsByType.set(item.entryType, list);
    }
  }
  const [entryRefs, terms] = await Promise.all([listEntriesRef(env, entryIdsByType), listTermsRef(env)]);
  const entryHrefMap = new Map<string, string>();
  await Promise.all(
    entryRefs.map(async (e) => {
      entryHrefMap.set(`${e.type}:${e.id}`, await canonicalEntryPath(env, e));
    }),
  );
  const termMap = new Map(terms.map((t) => [t.id, t]));

  const byId = new Map<number, NavItem & { id: number; parentId: number | null }>();
  for (const item of items) {
    byId.set(item.id, {
      id: item.id,
      parentId: item.parentId,
      label: item.label,
      href: resolveItemHref(item, entryHrefMap, termMap),
      newTab: item.newTab,
      children: [],
    });
  }

  const roots: (NavItem & { id: number; parentId: number | null })[] = [];
  for (const item of items) {
    const node = byId.get(item.id);
    if (!node) continue;
    if (item.parentId != null && byId.has(item.parentId)) {
      (byId.get(item.parentId)!.children as (NavItem & { id: number; parentId: number | null })[]).push(node);
    } else {
      roots.push(node);
    }
  }

  const strip = (node: NavItem & { id?: number; parentId?: number | null }): NavItem => ({
    label: node.label,
    href: node.href,
    newTab: node.newTab,
    children: (node.children ?? []).map(strip),
  });
  return roots.map(strip);
}

import type { Context } from "hono";

async function readSiteShell(env: AppEnv["Bindings"]): Promise<SiteShell> {
  const [navItems, footerItems, settings] = await Promise.all([
    getMenuItemsBySlug(env, "nav-primary"),
    getMenuItemsBySlug(env, "nav-footer"),
    getSettings(env),
  ]);
  return { navItems, footerItems, siteName: settings.siteName };
}

/** Loads the shell menus and site name used by every page. */
export async function loadSiteShell(env: AppEnv["Bindings"]): Promise<SiteShell>;
export async function loadSiteShell(c: Context<AppEnv>): Promise<SiteShell>;
export async function loadSiteShell(input: AppEnv["Bindings"] | Context<AppEnv>): Promise<SiteShell> {
  if ("env" in input && "get" in input && "set" in input) {
    const cached = input.get("siteShell");
    if (cached) return cached;
    const shell = await readSiteShell(input.env);
    input.set("siteShell", shell);
    return shell;
  }
  return readSiteShell(input as AppEnv["Bindings"]);
}
