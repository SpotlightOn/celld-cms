/**
 * The auth instance of the Worker.
 *
 * D1 through Drizzle: the D1 binding only exists per request, so the instance
 * is built per request as well.
 */

import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { ensureSchema } from "../../db/migrate";
import * as schema from "../../db/schema";
import type { AppEnv } from "../../types";
import { createAuth, type Auth } from "./index";

/**
 * Builds the auth instance for one request, backed by D1.
 *
 * `origin` is the origin of the request; it stands in for `BETTER_AUTH_URL`, so
 * the cookies and the links of the deployment fit to it.
 */
export async function createD1Auth(
  env: AppEnv["Bindings"],
  origin?: string,
): Promise<Auth> {
  await ensureSchema(env.DB);
  return createAuth({
    database: drizzleAdapter(drizzle(env.DB), { provider: "sqlite", schema }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL ?? origin,
    adminEmails: env.ADMIN_EMAILS?.split(",") ?? [],
  });
}
