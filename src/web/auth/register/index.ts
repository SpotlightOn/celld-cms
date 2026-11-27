/**
 * The register page.
 */

import { getAuth, sessionOf } from "../../../lib/auth/context";
import type { Route } from "../../route";
import { loadSiteShell } from "../../../lib/site-menus";
import { register } from "./backend";
import { renderRegister } from "./view";

/** `/register` — sign-up form. */
export const registerRoute: Route = {
  path: "/register",
  handler: async (c) => {
    const menus = await loadSiteShell(c.env);
    return c.html(
      renderRegister(c.req.path, sessionOf(c), {
        siteKey: c.env.TURNSTILE_SITE_KEY,
        site: menus,
      }),
    );
  },
};

/**
 * `/register` — creates the account and sends the code to the address.
 *
 * The account stays inactive until the code is entered: the sign-up creates no
 * session, and the sign-in of an unconfirmed address fails.
 */
export const registerSubmitRoute: Route = {
  path: "/register",
  method: "POST",
  handler: async (c) => {
    const form = await c.req.parseBody();
    const name = String(form.name ?? "");
    const email = String(form.email ?? "");
    const password = String(form.password ?? "");
    const token = String(form["cf-turnstile-response"] ?? "");
    const siteKey = c.env.TURNSTILE_SITE_KEY;
    const auth = await getAuth(c);

    const result = await register(
      auth,
      c.env,
      { name, email, password, token, remoteIp: c.req.header("cf-connecting-ip") },
      c.req.raw.headers,
    );

    if (result === "not-configured") {
      const menus = await loadSiteShell(c.env);
      return c.html(
        renderRegister(c.req.path, sessionOf(c), {
          siteKey,
          error: "The registration form is not configured.",
          site: menus,
        }),
        500,
      );
    }
    if (result === "not-confirmed") {
      const menus = await loadSiteShell(c.env);
      return c.html(
        renderRegister(c.req.path, sessionOf(c), {
          siteKey,
          error: "The check of the form did not pass. Please try again.",
          site: menus,
        }),
        400,
      );
    }
    if (result === "failed") {
      const menus = await loadSiteShell(c.env);
      return c.html(
        renderRegister(c.req.path, sessionOf(c), {
          siteKey,
          error: "The account could not be created.",
          site: menus,
        }),
        400,
      );
    }
    if (result === "no-mail") {
      // The account stands, the code did not go out: the page of the code can
      // send a new one.
      return c.redirect(`/verify?email=${encodeURIComponent(email)}&sent=0`, 303);
    }

    return c.redirect(`/verify?email=${encodeURIComponent(email)}`, 303);
  },
};
