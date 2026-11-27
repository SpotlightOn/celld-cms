# Troubleshooting (runbook)

## Quick checks

```sh
pnpm typecheck
pnpm test
pnpm build:client   # after client/admin changes
```

- Do not start dev/watch servers as part of automated fixes unless requested.
- Apply DB migrations through `0013` on the target environment.

## Database / schema

| Symptom | Checks |
| --- | --- |
| Missing columns/tables, SQL errors (`no such table/column`) | Apply migrations (`pnpm db:migrate` / `pnpm db:migrate:remote` / celld equivalent); verify `d1_migrations` and latest `0013_entry_revisions.sql` |
| Revisions/SEO/scheduling fields not persisting | Confirm migration level and that API/client payloads include fields; check `src/db/migrations.ts` bundled |
| Fresh local DB behavior differs | Runtime migration helper (`src/db/migrate.ts`) may apply pending bundled migrations when schema is uninitialized |

## Auth & sessions

| Symptom | Checks |
| --- | --- |
| Sign-up/verify/login issues | `BETTER_AUTH_SECRET` set, `BETTER_AUTH_URL`/origin correct, cookies/redirects, rate limits (429 on `POST /api/auth/*`, 20/10 min/IP) |
| Verification mail not received | SMTP config; without SMTP mails go to dev logs |
| Unexpected admin/editor access | `ADMIN_EMAILS`, roles/permissions (`docs/auth.md`), route access guards |

## Contact / forms / Turnstile

| Symptom | Checks |
| --- | --- |
| Form rejected or "check did not pass" | Turnstile site/secret keys for environment; test keys in `.dev.vars.example` pass by design |
| 429 on submit | Contact/form rate limit (5/10 min/IP per covered handler) |
| Mail not delivered | SMTP settings/recipient and server logs |

## Content rendering & visibility

| Symptom | Checks |
| --- | --- |
| Entry not publicly visible | `published`, `publish_at` (effective visibility), `noindex` effects on sitemap/feed/search/listings, canonical/hierarchical URL settings |
| Preview unavailable or indexed | Use `/preview/:type/:id` (editor access, noindex); check auth/session |
| Stale public content for signed-in users | Cache is session-aware (`private, no-cache` for authenticated responses) |

## Media

| Symptom | Checks |
| --- | --- |
| Upload/read failures | `MEDIA_R2` binding/bucket, permissions/config |
| Focal point/caption/credit not shown | Entry/media saved with fields (`focal_x/y`, `caption`, `credit`), migration `0012` applied, relevant render path (e.g. teaser/blog thumbnails use focal point; Puck Image supports caption/credit) |

## Admin/editor UI

| Symptom | Checks |
| --- | --- |
| SPA/assets outdated | Rebuild client: `pnpm build:client`; assets served from `public/assets/` with cache headers in `public/_headers` |
| History/restore issues | `entry_revision` table and migration `0013`, API responses, retention keeps latest 3 revisions per entry |

## Deployment targets

- **Cloudflare:** verify D1/R2/KV bindings and IDs, secrets/vars, remote migrations, `pnpm exec wrangler types` after config changes.
- **celld:** supported Wrangler config subset, bucket/env vars, celld migration command; runtime/node-API differences may require project-specific compatibility paths.
- See `docs/deployment.md`, `docs/database.md`, `docs/auth.md`.
