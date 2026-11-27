import { renderPage as defaultLayout } from "./default";

export { renderPage as defaultLayout } from "./default";
export type { Asset, PageProps, SiteShell } from "./default";

/** Available document layouts. */
export const layouts = {
  default: defaultLayout,
} as const;

export type LayoutName = keyof typeof layouts;
