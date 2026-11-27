/**
 * The schema of the project.
 *
 * The Worker applies the pending migrations itself, so a Worker that starts
 * against an empty database — a fresh celld development store, a new D1
 * database — serves the app instead of failing every query. The migrations are
 * recorded in the same table the Wrangler and celld CLIs use, so a database
 * that the Worker prepared is not migrated twice.
 */

import { migrations } from "./migrations";

/** The table the Wrangler and celld CLIs record applied migrations in. */
const bookkeepingTable = "d1_migrations";

/** The schema of the bookkeeping table, the same one Wrangler creates. */
const bookkeepingSchema =
  `CREATE TABLE IF NOT EXISTS ${bookkeepingTable} (` +
  "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
  "name TEXT UNIQUE, " +
  "applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL" +
  ")";

/** One pending migration per isolate and database. */
const running = new WeakMap<D1Database, Promise<void>>();

/** The names of the migrations the database records as applied. */
async function appliedMigrations(db: D1Database): Promise<Set<string>> {
  const table = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .bind(bookkeepingTable)
    .first<{ name: string }>();
  if (!table) {
    return new Set();
  }
  const { results } = await db.prepare(`SELECT name FROM ${bookkeepingTable}`).all<{ name: string }>();
  return new Set(results.map((row) => row.name));
}

/**
 * The statements of a migration.
 *
 * Drizzle Kit writes the statements of a file separated by a marker; D1 runs
 * one statement per call, because `exec()` splits its input at the line breaks
 * and a statement of Drizzle spans several lines.
 */
function statementsOf(sql: string): string[] {
  return sql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim().replace(/;$/, ""))
    .filter((statement) => statement.length > 0);
}

/** Applies every migration the database has not recorded yet. */
async function applyPendingMigrations(db: D1Database): Promise<void> {
  const applied = await appliedMigrations(db);
  const pending = migrations.filter((migration) => !applied.has(migration.name));
  if (pending.length === 0) {
    return;
  }

  await db.prepare(bookkeepingSchema).run();
  for (const migration of pending) {
    for (const statement of statementsOf(migration.sql)) {
      await db.prepare(statement).run();
    }
    await db
      .prepare(`INSERT INTO ${bookkeepingTable} (name) VALUES (?)`)
      .bind(migration.name)
      .run();
  }
}

/**
 * Makes sure the schema of the database is in place.
 *
 * The check runs once per isolate and database. A failure is not remembered:
 * the next request tries again.
 */
export function ensureSchema(db: D1Database): Promise<void> {
  const pending = running.get(db);
  if (pending) {
    return pending;
  }
  const promise = applyPendingMigrations(db).catch((error: unknown) => {
    running.delete(db);
    throw error;
  });
  running.set(db, promise);
  return promise;
}
