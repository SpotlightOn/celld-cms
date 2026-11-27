/**
 * The emoji page.
 *
 * The page brings its own stylesheet and its own script; the Worker serves
 * both, the shared sheets come from the asset layer.
 */

import { sessionOf } from "../../lib/auth/context";
import type { Route } from "../route";
import { loadSiteShell } from "../../lib/site-menus";
import { assets, path } from "./paths";
import style from "./style.css";
import script from "./script.txt";
import { renderEmojis } from "./view";

/** `/hi` — the emoji list. */
export const emojisRoute: Route = {
  path,
  handler: async (c) => {
    const menus = await loadSiteShell(c.env);
    return c.html(renderEmojis(c.req.path, sessionOf(c), menus));
  },
};

/** `/hi/style.css` — the stylesheet of the page. */
export const emojisStyleRoute: Route = {
  path: assets[0].href,
  handler: () => new Response(style, { headers: { "content-type": "text/css; charset=utf-8" } }),
};

/** `/hi/script.js` — the script of the page. */
export const emojisScriptRoute: Route = {
  path: assets[1].href,
  handler: () =>
    new Response(script, { headers: { "content-type": "text/javascript; charset=utf-8" } }),
};

/** Routes of the emojis page. */
export const routes: readonly Route[] = [emojisRoute, emojisStyleRoute, emojisScriptRoute];
