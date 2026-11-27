import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { sessionOf } from "../../lib/auth/context";
import type { AppEnv } from "../../types";
import { loadSiteShell } from "../../lib/site-menus";
import { renderError } from "./view";

/** The page for a request that failed. */
export async function errorHandler(error: Error, c: Context<AppEnv>): Promise<Response> {
  const menus = await loadSiteShell(c.env).catch(() => ({ navItems: [], footerItems: [], siteName: "celld-hono" }));
  if (error instanceof HTTPException) {
    return c.html(
      renderError(error.status, error.message, c.req.path, sessionOf(c), menus),
      error.status,
    );
  }
  console.error(error);
  return c.html(
    renderError(500, "The request could not be handled.", c.req.path, sessionOf(c), menus),
    500,
  );
}
