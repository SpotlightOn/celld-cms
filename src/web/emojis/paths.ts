/**
 * The identity of the page: the path and the assets.
 *
 * The index and the view share it, so the links of the page and the routes
 * that serve them cannot drift apart.
 */

/** The path of the page. */
export const path = "/hi";

/** The assets of the page, served by the Worker. */
export const assets = [
  { href: `${path}/style.css`, kind: "style" },
  { href: `${path}/script.js`, kind: "script" },
] as const;
