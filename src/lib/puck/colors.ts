/** Named background colors for content blocks, shared by editor and renderer. */
export const heroBackgrounds = {
  none: { label: "None", background: "", color: "" },
  light: { label: "Light", background: "#f3f4f6", color: "#16181d" },
  dark: { label: "Dark", background: "#16181d", color: "#ffffff" },
  accent: { label: "Accent", background: "#2f5bd7", color: "#ffffff" },
} as const;

export type HeroBackground = keyof typeof heroBackgrounds;

export const heroBackgroundChoices = Object.entries(heroBackgrounds).map(([value, item]) => ({
  value,
  label: item.label,
}));

/** Returns the palette entry for a stored value, falling back to "none". */
export function heroBackground(value: unknown): (typeof heroBackgrounds)[HeroBackground] {
  const key = String(value ?? "");
  return key in heroBackgrounds
    ? heroBackgrounds[key as HeroBackground]
    : heroBackgrounds.none;
}
