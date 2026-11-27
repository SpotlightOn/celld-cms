import { applyD1Migrations, env } from "cloudflare:test";

/**
 * Applies the D1 migrations before the tests run.
 *
 * Setup files run outside the per-test-file storage isolation and may run more
 * than once. `applyD1Migrations` only applies migrations that are not applied
 * yet, so calling it here is safe.
 */
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
