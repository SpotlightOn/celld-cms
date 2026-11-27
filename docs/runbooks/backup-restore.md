# Backup & restore (runbook)

Compact operational notes for D1, R2, and KV data.

## Scope

| Store | Contains | Notes |
| --- | --- | --- |
| D1 (`DB`) | Auth tables, content (`entry`, `entry_revision`, `content_type`), media metadata, taxonomy/menus, settings-adjacent app data, `rate_limit`, migration state (`d1_migrations`) | Primary structured data |
| R2 (`MEDIA_R2`) | Uploaded media objects (files/keys referenced by `media`) | Binary assets; restore must keep keys/refs consistent with DB |
| KV (`SETTINGS`) | Site settings (e.g. `siteName`, `home`, `hierarchicalUrls`) | Small but important config state |

## Before changes

- Identify target: local (`wrangler --local` / `.wrangler/state`), Cloudflare remote, or celld.
- Record app version/migration level (latest expected: `0013_entry_revisions.sql`).
- Prefer maintenance window for restore operations.

## D1

### Cloudflare (Wrangler)

- Export/backup and import/restore using Wrangler D1 tooling appropriate to your environment/account (e.g. `wrangler d1 export DB --remote --output backup.sql` / `wrangler d1 execute DB --remote --file backup.sql` if supported by your installed Wrangler version). Verify exact subcommands/flags with `pnpm exec wrangler d1 --help`.
- After restore, apply missing migrations if needed: `pnpm db:migrate:remote`.

### Local

- Local state is under `.wrangler/state/...` for Wrangler dev/test contexts (paths may vary by tool/version). Back up by copying the relevant local D1 state while services are stopped.
- Reapply migrations: `pnpm db:migrate`.

### celld

- Use celld D1 operations for the target bucket/environment (deployment docs use `celld d1 migrations apply DB . --bucket $CELLD_BUCKET`). For export/import, use the celld CLI capabilities available in your environment and verify with `celld d1 --help`.
- After restore, apply migrations to target.

## R2 (`MEDIA_R2`)

- Back up objects by syncing/copying bucket contents (Wrangler R2, S3-compatible tooling, or provider tools depending on target).
- Restore objects with original keys to preserve `media` references/URLs.
- If keys change, update corresponding `media` records (and any stored references) consistently.

## KV (`SETTINGS`)

- Export key/value pairs before destructive changes; restore known keys (`siteName`, `hierarchicalUrls`, `home`, etc.) as needed.
- Validate public rendering/navigation after restore.

## Validation after restore

- Confirm migrations applied through `0013` and app starts.
- Spot-check: login/admin access, entry rendering, media files, menus/settings, sitemap/feed/search, preview and revisions.
- Run checks when feasible: `pnpm typecheck && pnpm test` (and `pnpm build:client` if client changed).
