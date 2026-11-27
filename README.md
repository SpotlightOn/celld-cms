# celld-hono

Hono app for Cloudflare Workers (and celld) with D1 auth (Better Auth), a React Admin + Puck CMS, typed content entries, media, navigation, search, feeds, and SEO-aware public rendering.

![Screenshot](docs/screenshot.avif)

## Quick start

```sh
pnpm install
cp .dev.vars.example .dev.vars
pnpm auth:secret
pnpm db:migrate
pnpm dev
```

- Local (Workers): `pnpm dev` → http://127.0.0.1:8787
- Local (celld): `pnpm celld:dev` → http://127.0.0.1:9876
- Checks: `pnpm typecheck && pnpm test`

## Documentation

| Topic | Page |
| --- | --- |
| Architecture & routing | [docs/routing.md](docs/routing.md) |
| CMS, content model, editor, preview, SEO, revisions | [docs/cms.md](docs/cms.md) |
| Auth, roles, access | [docs/auth.md](docs/auth.md) |
| Database & migrations | [docs/database.md](docs/database.md) |
| Deployment & environment | [docs/deployment.md](docs/deployment.md) |
| Testing | [docs/testing.md](docs/testing.md) |
| Runbooks | [docs/runbooks/](docs/runbooks/) |
| Roadmap / backlog | [docs/TODO.md](docs/TODO.md) |
