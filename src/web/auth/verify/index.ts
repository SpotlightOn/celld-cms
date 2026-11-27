import { getAuth, sessionOf } from "../../../lib/auth/context";
import { sendCode } from "../../../lib/auth/code";
import { redirectWithCookies } from "../../../lib/auth/redirect";
import type { Route } from "../../route";
import { loadSiteShell } from "../../../lib/site-menus";
import { renderVerify } from "./view";

/** `/verify` — the form for the code of the confirmation mail. */
export const verifyRoute: Route = {
  path: "/verify",
  handler: async (c) => {
    const sent = c.req.query("sent");
    const menus = await loadSiteShell(c.env);
    return c.html(
      renderVerify(c.req.path, sessionOf(c), {
        email: c.req.query("email") ?? "",
        ...(sent === "0" ? { error: "The code did not go out. Please send a new one." } : {}),
        site: menus,
      }),
    );
  },
};

/** `/verify` — checks the code and signs the user in. */
export const verifySubmitRoute: Route = {
  path: "/verify",
  method: "POST",
  handler: async (c) => {
    const form = await c.req.parseBody();
    const email = String(form.email ?? "");
    const otp = String(form.otp ?? "");
    const auth = await getAuth(c);
    try {
      const { headers } = await auth.api.verifyEmailOTP({
        body: { email, otp },
        headers: c.req.raw.headers,
        returnHeaders: true,
      });
      return redirectWithCookies(headers, "/account");
    } catch {
      const menus = await loadSiteShell(c.env);
      return c.html(
        renderVerify(c.req.path, sessionOf(c), {
          email,
          error: "The code did not work. It is valid for 5 minutes.",
          site: menus,
        }),
        400,
      );
    }
  },
};

/** `/verify/resend` — sends a new code to the address. */
export const verifyResendRoute: Route = {
  path: "/verify/resend",
  method: "POST",
  handler: async (c) => {
    const form = await c.req.parseBody();
    const email = String(form.email ?? "");
    const auth = await getAuth(c);
    await auth.api.sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: c.req.raw.headers,
    });
    // The plugin stored the code, the app sends the mail.
    const sent = await sendCode(auth, c.env, email);
    const menus = await loadSiteShell(c.env);
    return c.html(
      renderVerify(c.req.path, sessionOf(c), {
        email,
        notice:
          sent === "failed"
            ? "The code did not go out. Please try again."
            : "If the address belongs to an account, a new code is on its way.",
        site: menus,
      }),
    );
  },
};
