import { getAuth, sessionOf } from "../../../lib/auth/context";
import { redirectWithCookies } from "../../../lib/auth/redirect";
import type { Route } from "../../route";

/** `/logout` — ends the session and redirects home. */
export const logoutRoute: Route = {
  path: "/logout",
  method: "POST",
  handler: async (c) => {
    const auth = await getAuth(c);
    const { headers } = await auth.api.signOut({
      headers: c.req.raw.headers,
      returnHeaders: true,
    });
    return redirectWithCookies(headers, "/");
  },
};
