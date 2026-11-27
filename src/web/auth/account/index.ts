import { currentSession, getAuth } from "../../../lib/auth/context";
import type { Route } from "../../route";
import { loadSiteShell } from "../../../lib/site-menus";
import { renderAccount } from "./view";

/** `/account` — the profile of the signed-in user. */
export const accountRoute: Route = {
  path: "/account",
  access: { session: true },
  handler: async (c) => {
    const menus = await loadSiteShell(c.env);
    return c.html(renderAccount(c.req.path, currentSession(c), menus));
  },
};

/** `/account` — updates the profile of the signed-in user. */
export const accountSubmitRoute: Route = {
  path: "/account",
  method: "POST",
  access: { session: true },
  handler: async (c) => {
    const session = currentSession(c);
    const menus = await loadSiteShell(c.env);
    const form = await c.req.parseBody();
    const name = String(form.name ?? "").trim();

    if (!name) {
      return c.html(renderAccount(c.req.path, session, menus, { error: "Name is required.", name }), 400);
    }

    try {
      const auth = await getAuth(c);
      const res = await (auth.api as any).updateUser({
        body: { name },
        headers: c.req.raw.headers,
      });
      if (res?.error) {
        return c.html(renderAccount(c.req.path, session, menus, { error: "Could not update profile.", name }), 400);
      }
      const updatedSession = await auth.api.getSession({ headers: c.req.raw.headers });
      if (updatedSession) c.set("session", updatedSession);
      return c.html(renderAccount(c.req.path, currentSession(c), menus, { saved: true }));
    } catch {
      return c.html(renderAccount(c.req.path, session, menus, { error: "Could not update profile.", name }), 400);
    }
  },
};
