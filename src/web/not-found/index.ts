import type { Context } from "hono";
import { sessionOf } from "../../lib/auth/context";
import type { AppEnv } from "../../types";
import { loadSiteShell } from "../../lib/site-menus";
import { renderNotFound } from "./view";

/** The page for a path that no route answers. */
export const notFoundHandler = async (c: Context<AppEnv>) => {
  const menus = await loadSiteShell(c.env);
  return c.html(renderNotFound(c.req.path, sessionOf(c), menus), 404);
};
