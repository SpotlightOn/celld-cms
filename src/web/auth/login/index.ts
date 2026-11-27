/**
 * The business logic of the login page.
 */

import { getAuth, sessionOf } from "../../../lib/auth/context";
import { sendCode } from "../../../lib/auth/code";
import { redirectWithCookies } from "../../../lib/auth/redirect";
import type { Route } from "../../route";
import { loadSiteShell } from "../../../lib/site-menus";
import { signIn } from "./backend";
import { renderLogin } from "./view";

/** `/login` — sign-in form. */
export const loginRoute: Route = {
  path: "/login",
  handler: async (c) => {
    const menus = await loadSiteShell(c.env);
    return c.html(renderLogin(c.req.path, sessionOf(c), { site: menus }));
  },
};

/** `/login` — signs the user in and redirects to the account page. */
export const loginSubmitRoute: Route = {
  path: "/login",
  method: "POST",
  handler: async (c) => {
    const form = await c.req.parseBody();
    const email = String(form.email ?? "");
    const password = String(form.password ?? "");
    const auth = await getAuth(c);
    const result = await signIn(auth, email, password, c.req.raw.headers);

    if (result.ok) {
      return redirectWithCookies(result.headers, "/account");
    }
    if (result.reason === "not-confirmed") {
      // The auth layer stored a new code, the app sends it.
      const sent = await sendCode(auth, c.env, email);
      const menus = await loadSiteShell(c.env);
      return c.html(
        renderLogin(c.req.path, sessionOf(c), {
          unconfirmed: email,
          ...(sent === "failed" ? { noCode: true } : {}),
          site: menus,
        }),
        403,
      );
    }
    const menus = await loadSiteShell(c.env);
    return c.html(
      renderLogin(c.req.path, sessionOf(c), { error: "Wrong email or password.", site: menus }),
      401,
    );
  },
};
