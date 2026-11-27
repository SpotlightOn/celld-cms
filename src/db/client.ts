/**
 * The database of the request.
 */

import { drizzle } from "drizzle-orm/d1";
import type { AppEnv } from "../types";
import * as appSchema from "./app-schema";
import * as authSchema from "./schema";

/** The tables of the app and of the auth. */
export const schema = { ...authSchema, ...appSchema };

/** The database of the request, with the tables of the app. */
export function database(env: AppEnv["Bindings"]) {
  return drizzle(env.DB, { schema });
}
