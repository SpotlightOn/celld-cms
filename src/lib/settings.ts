import type { Context } from "hono";
import type { AppEnv } from "../types";
import { defaultSettings, normalizeSettings, type SiteSettings } from "./settings/normalize";

export { defaultSettings, normalizeSettings, type SiteSettings };

const SETTINGS_KEY = "global";

async function readSettings(env: AppEnv["Bindings"]): Promise<SiteSettings> {
  const stored = await env.SETTINGS.get(SETTINGS_KEY, "json");
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    return { ...defaultSettings };
  }
  return normalizeSettings(stored);
}

/** Reads global site settings, merged with defaults. */
export async function getSettings(env: AppEnv["Bindings"]): Promise<SiteSettings>;
export async function getSettings(c: Context<AppEnv>): Promise<SiteSettings>;
export async function getSettings(input: AppEnv["Bindings"] | Context<AppEnv>): Promise<SiteSettings> {
  if ("env" in input && "get" in input && "set" in input) {
    const cached = input.get("settings");
    if (cached) return cached;
    const settings = await readSettings(input.env);
    input.set("settings", settings);
    return settings;
  }
  return readSettings(input as AppEnv["Bindings"]);
}

/** Writes global site settings. */
export async function saveSettings(env: AppEnv["Bindings"], settings: SiteSettings): Promise<void> {
  await env.SETTINGS.put(SETTINGS_KEY, JSON.stringify(normalizeSettings(settings)));
}
