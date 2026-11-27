import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../../types";

/**
 * The content security policy of the pages.
 *
 * Scripts and styles are served from this deployment, the Turnstile widget from
 * Cloudflare. `style-src` allows inline styles because the editor sets them on
 * its own nodes.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://rsms.me",
  "img-src 'self' data: blob:",
  "font-src 'self' https://rsms.me",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** Sets the content security policy header on responses. */
export const cspMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.header("Content-Security-Policy", csp);
  await next();
};
