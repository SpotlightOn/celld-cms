# Database

Cloudflare D1 with Drizzle. Auth schema is generated; app schema is hand-written.

## Schema

- `src/db/schema.ts` — Better Auth tables (CLI-generated): `pnpm auth:schema`
- `src/db/app-schema.ts` — app tables: `content_type`, `entry`, `entry_revision`, `media`, `taxonomy`, `term`, `term_assignment`, `menu`, `menu_item`, `rate_limit`
- `drizzle.config.ts` reads both schemas.

Key entry/media fields (current): hierarchy (`parent_id`, `weight`), SEO/scheduling (`excerpt`, `meta_description`, `noindex`, `publish_at`, `og_image_id`), media metadata (`alt`, `caption`, `credit`, `focal_x`, `focal_y`), revisions in `entry_revision`.

## Migrations

```sh
pnpm db:generate     # generate SQL in drizzle/ and bundle src/db/migrations.ts
pnpm db:migrate      # wrangler d1 migrations apply DB --local
pnpm db:migrate:remote
```

- Source of truth for SQL: `drizzle/*.sql` (Wrangler/celld apply from `migrations_dir: "drizzle"`).
- `src/db/migrations.ts` is bundled from `drizzle/*.sql` by `scripts/build-migrations.ts` so the Worker can apply pending migrations at runtime when needed.
- Apply to all targets (local, remote Cloudflare, celld fleet). Current schema includes migrations through `0013_entry_revisions.sql`.

## Runtime migration behavior

`src/db/migrate.ts` can apply pending migrations when a database has no schema yet (useful for fresh local/celld dev stores). Statements are split/executed safely for D1; applied migrations are recorded in `d1_migrations` to avoid reapplying.

## Binding

`wrangler.jsonc` declares D1 binding `DB` with `migrations_dir: "drizzle"`. Replace placeholder `database_id` for deployed Cloudflare databases. Keep `wrangler.jsonc` compatible with celld deploy constraints.
