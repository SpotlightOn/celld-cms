/**
 * The route guard.
 *
 * A route declares what it demands; the guard checks the caller against it.
 * The check runs in three steps: a session must exist, the user must hold one
 * of the required roles, and the user must hold the required permissions.
 */

import type { MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "../../types";
import type { Access } from "./access";
import { denialFor } from "./access";
import { sessionOf } from "./context";

/** Middleware that admits only callers who meet the route's access rules. */
export function requireAccess(access: Access): MiddlewareHandler<AppEnv> {
  return createMiddleware<AppEnv>(async (c, next) => {
    const session = sessionOf(c);
    if (!session) {
      throw new HTTPException(401, { message: "Sign in to open this page." });
    }

    const denial = denialFor(session.user, access);
    if (denial === "role") {
      throw new HTTPException(403, { message: "This page needs another role." });
    }
    if (denial === "permission") {
      throw new HTTPException(403, { message: "This page needs another permission." });
    }

    await next();
  });
}
