import { sessionOf } from "../../lib/auth/context";
import { loadSiteShell } from "../../lib/site-menus";
import type { Route } from "../route";
import { searchEntries } from "./backend";
import { renderSearchPage } from "./view";

export const searchRoute: Route = {
  path: "/search",
  handler: async (c) => {
    const q = String(c.req.query("q") ?? "").trim();
    const [menus, results] = await Promise.all([loadSiteShell(c.env), searchEntries(c.env, q)]);
    const origin = new URL(c.req.url).origin;
    const canonical = `${origin}/search${q ? `?q=${encodeURIComponent(q)}` : ""}`;
    return c.html(renderSearchPage(c.req.path, sessionOf(c), menus, q, results, canonical));
  },
};

export const routes: readonly Route[] = [searchRoute];
