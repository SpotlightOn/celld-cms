import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../../types";

const unsafeMethods = new Set(["POST", "PUT", "DELETE", "PATCH"]);

/** Rejects cross-site state-changing requests. */
export const csrfMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!unsafeMethods.has(c.req.method.toUpperCase())) {
    await next();
    return;
  }

  const secFetchSite = c.req.header("Sec-Fetch-Site");
  if (secFetchSite === "cross-site") {
    return c.text("Cross-site request blocked.", 403);
  }

  const origin = c.req.header("Origin");
  if (origin) {
    const requestOrigin = new URL(c.req.url).origin;
    const allowed = new Set([requestOrigin]);
    if (c.env.BETTER_AUTH_URL) {
      try {
        allowed.add(new URL(c.env.BETTER_AUTH_URL).origin);
      } catch {
        // ignore invalid config
      }
    }
    try {
      if (!allowed.has(new URL(origin).origin)) {
        return c.text("Cross-origin request blocked.", 403);
      }
    } catch {
      return c.text("Invalid request origin.", 403);
    }
  }

  await next();
};
