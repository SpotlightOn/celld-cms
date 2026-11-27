/**
 * Auth state of the current request.
 *
 * The auth instance and the session live in the Hono context, so a route, the
 * guard that ran before it and the header of the page read the same objects.
 */

import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "../../types";
import { createD1Auth } from "./d1";
import type { Auth, Session } from "./index";

/** The auth instance of the current request, built on first use. */
export async function getAuth(c: Context<AppEnv>): Promise<Auth> {
  const existing = c.get("auth");
  if (existing) {
    return existing;
  }
  const auth = await createD1Auth(c.env, new URL(c.req.url).origin);
  c.set("auth", auth);
  return auth;
}

/**
 * Resolves the session of the request.
 *
 * Every page needs it: the header shows the user menu from it. The session is
 * null when nobody is signed in.
 */
export const sessionMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const auth = await getAuth(c);
  c.set("session", await auth.api.getSession({ headers: c.req.raw.headers }));
  await next();
});

/** The session of the signed-in user. Throws when the request has none. */
export function currentSession(c: Context<AppEnv>): Session {
  const session = c.get("session");
  if (!session) {
    throw new HTTPException(401, { message: "Sign in to open this page." });
  }
  return session;
}

/** The session of the request, or null when nobody is signed in. */
export function sessionOf(c: Context<AppEnv>): Session | null {
  return c.get("session") ?? null;
}
