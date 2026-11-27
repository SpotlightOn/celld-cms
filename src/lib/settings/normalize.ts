/** Global site settings. */
export interface SiteSettings {
  /** Public name of the site. */
  siteName: string;
  /** Use hierarchical slug paths for entries (`true`/`false`). */
  hierarchicalUrls: string;
  /** Additional string settings. */
  [key: string]: string;
}

export const defaultSettings: SiteSettings = {
  siteName: "celld-hono",
  hierarchicalUrls: "false",
};

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function normalizeBoolString(value: unknown, fallback: "true" | "false"): "true" | "false" {
  if (value === true || value === "true" || value === "1" || value === 1) return "true";
  if (value === false || value === "false" || value === "0" || value === 0) return "false";
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    if (v === "true" || v === "1" || v === "yes" || v === "on") return "true";
    if (v === "false" || v === "0" || v === "no" || v === "off" || v === "") return "false";
  }
  return fallback;
}

/** Normalizes and validates a settings update payload. */
export function normalizeSettings(input: unknown): SiteSettings {
  const value = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};
  const settings: SiteSettings = { ...defaultSettings };
  for (const [key, raw] of Object.entries(value)) {
    if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(key)) continue;
    const text = asString(raw);
    if (text === undefined) continue;
    settings[key] = text.trim();
  }
  if (!settings.siteName) settings.siteName = defaultSettings.siteName;
  settings.hierarchicalUrls = normalizeBoolString(settings.hierarchicalUrls, "false");
  return settings;
}
