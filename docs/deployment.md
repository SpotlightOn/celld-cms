# Deployment

Same source and `wrangler.jsonc` target Cloudflare Workers and celld.

## Environment & bindings

Configure via Wrangler secrets/vars (Cloudflare) or config vars (celld). See `.dev.vars.example` for local development.

Common variables/bindings: `DB` (D1), `MEDIA_R2` (R2), `SETTINGS` (KV), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ADMIN_EMAILS`, SMTP settings, Turnstile keys. Regenerate runtime types after config changes: `pnpm exec wrangler types`.

## Client bundle

`pnpm build:client` builds the React Admin SPA to `public/assets/`. `dev`, `deploy`, and `celld:deploy` run it.

## Commands

```sh
pnpm dev             # build client + wrangler dev
pnpm build           # wrangler deploy --dry-run --outdir dist
pnpm deploy          # build client + wrangler deploy
pnpm celld:dev
pnpm celld:deploy
pnpm db:migrate      # local D1
pnpm db:migrate:remote
```

## Cloudflare

1. Create/configure D1, R2, KV bindings in `wrangler.jsonc` (set real `database_id`).
2. Set secrets/vars (`wrangler secret put ...`).
3. Apply migrations: `pnpm db:migrate:remote`.
4. Deploy: `pnpm deploy`.

## celld

1. Set deployment env (`CELLD_BUCKET`, `S3_ENDPOINT`, `AWS_REGION` as required).
2. `pnpm celld:deploy`
3. Apply migrations: `celld d1 migrations apply DB . --bucket $CELLD_BUCKET`

`celld deploy` accepts a limited subset of Wrangler config keys; avoid unsupported top-level keys in the deployed config.

## Differences / notes

- Cloudflare and celld differ in secret/config handling, local store behavior, and Node API coverage; the app includes compatibility choices (e.g. password hashing, runtime migration support). See `docs/auth.md` and `docs/database.md`.
- Keep caches/headers in mind: anonymous public pages revalidate by default, authenticated responses are private; assets follow `public/_headers`.
- Apply all migrations (through `0013`) before relying on SEO/scheduling/revisions/media-meta features.
