import type { AppEnv } from "../types";
import { getEntryPath } from "../web/admin/entries/backend";
import { getSettings } from "./settings";

export type EntryRef = { id: number; type: string; slug: string; parentId?: number | null };

export async function isHierarchicalUrls(env: AppEnv["Bindings"]): Promise<boolean> {
  const settings = await getSettings(env);
  return settings.hierarchicalUrls === "true";
}

export function flatEntryPath(type: string, slug: string): string {
  if (type === "page") return `/page/${encodeURIComponent(slug)}`;
  if (type === "post") return `/post/${encodeURIComponent(slug)}`;
  return `/entry/${encodeURIComponent(type)}/${encodeURIComponent(slug)}`;
}

export function hierarchicalEntryPath(type: string, path: string): string {
  const encoded = path
    .split("/")
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
    .join("/");
  if (type === "page") return `/page/${encoded}`;
  if (type === "post") return `/post/${encoded}`;
  return `/entry/${encodeURIComponent(type)}/${encoded}`;
}

export async function canonicalEntryPath(env: AppEnv["Bindings"], row: EntryRef): Promise<string> {
  if (await isHierarchicalUrls(env)) {
    const path = await getEntryPath(env, { id: row.id, type: row.type, slug: row.slug, parentId: row.parentId ?? null });
    return hierarchicalEntryPath(row.type, path);
  }
  return flatEntryPath(row.type, row.slug);
}
