import type { Handler } from "hono";
import type { Access } from "../lib/auth/access";
import type { AppEnv } from "../types";

/** One entry of the route manifest: a path and the handler that serves it. */
export interface Route {
  /** Path pattern as Hono understands it: `/contact`, `/posts/:slug`, or `*`. */
  path: string;
  /** HTTP method the route answers. Defaults to `GET`. */
  method?: "GET" | "POST" | "PUT" | "DELETE";
  /** The handler of the route. */
  handler: Handler<AppEnv>;
  /** Who may call the route. A route without it is public. */
  access?: Access;
}
