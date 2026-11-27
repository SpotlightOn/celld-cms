/**
 * The auth API of the Worker.
 *
 * Better Auth answers the sign-up, the sign-in, the sign-out and the session
 * endpoints; the handler takes the raw request of the Worker.
 */

import type { Context } from "hono";
import { getAuth } from "../../lib/auth/context";
import type { AppEnv } from "../../types";

/** The handler of `/api/auth/*`. */
export const authHandler = async (c: Context<AppEnv>): Promise<Response> =>
  (await getAuth(c)).handler(c.req.raw);
