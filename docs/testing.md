# Testing

## Runtime tests (Vitest)

Vitest runs in the Workers runtime via `@cloudflare/vitest-plugin`.

```sh
pnpm typecheck
pnpm test
```

- `SELF.fetch` exercises the app, routing, middleware, and bindings.
- Migrations are applied in test setup (`test/apply-migrations.ts`).
- Test config derives bindings from Wrangler config and sets test env/secrets.

Coverage areas include routes/layout, auth, contact/turnstile, SMTP, content/pages APIs and rendering behavior.

Notes:
- Static asset serving is handled by the asset layer, not fully covered by `SELF.fetch`; verify assets with dev servers when needed.
- Some tests (Turnstile/contact integration, SMTP dialogue) use test keys/fake servers or network-dependent flows as implemented.

## Browser tests (Playwright)

```sh
pnpm test:e2e   # builds client, then runs Playwright
```

Run Playwright only when explicitly requested. Install a browser if needed (`pnpm exec playwright install chromium` or `CHROMIUM_PATH`).

## Before finishing changes

- Server/shared changes: `pnpm typecheck && pnpm test`
- Client/admin changes: `pnpm build:client && pnpm typecheck && pnpm test`
- Do not start dev/watch servers as part of automated checks unless requested.
