/**
 * Config for the Better Auth CLI (`auth generate`).
 *
 * The CLI reads the auth options to write the schema; it never talks to a
 * database. D1 only exists inside a Worker, so the CLI runs on the memory
 * adapter while the Worker uses the same options against D1.
 */

import { memoryAdapter } from "better-auth/adapters/memory";
import { createAuth } from "./src/lib/auth";

export const auth = createAuth({
  database: memoryAdapter({}),
  secret: "cli-only-secret-not-used-for-any-request",
});
