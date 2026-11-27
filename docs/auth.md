# Auth

[Better Auth](https://www.better-auth.com/) with D1/Drizzle. Sessions are resolved per request and used for UI and route guards.

## Modules

| Module | Purpose |
| --- | --- |
| `src/lib/auth/index.ts` | Auth instance/options/plugins |
| `src/lib/auth/d1.ts` | Request-bound D1 auth setup |
| `src/lib/auth/context.ts` | Session/auth in request context |
| `src/lib/auth/guard.ts` | Route access middleware |
| `src/lib/auth/access.ts` | Roles/permissions (`editorAccess`, `adminAccess`, checks) |
| `src/lib/auth/pages.ts` | Account pages/access mapping |
| `src/lib/auth/code.ts`, `src/lib/mail.ts`, `src/lib/smtp.ts` | Verification/contact mail delivery |
| `src/lib/auth/redirect.ts` | Redirect handling with session cookies |
| `src/lib/auth/password.ts` | Password hashing (Web Crypto/PBKDF2 for compatibility) |

## Environment

Configured via `.dev.vars` (local) / secrets & vars (deployed): `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (optional), `ADMIN_EMAILS`, SMTP settings, Turnstile keys. See `.dev.vars.example`.

## Verification & mail

- Sign-up requires email verification (OTP flow via Better Auth email OTP plugin; app sends mail).
- Unconfigured SMTP falls back to dev logging (useful locally; `celld dev --logs` to see output).
- Responses avoid leaking account existence details.

## Roles & permissions

- `user`: baseline access.
- `editor`/`page:write`: content editing access (scoped to owned entries where applicable).
- `admin`: full admin permissions.

Routes declare `access`; guards enforce session/role/permission and return 401/403 as appropriate. UI (e.g. user menu) uses the same access rules.

## Rate limiting & protection

- IP-based fixed-window limits (D1-backed, per IP via `cf-connecting-ip`): `POST /api/auth/*` = 20 requests / 10 minutes; contact/form submissions (API and page POST handlers) = 5 requests / 10 minutes. Limited responses return `429` with `Retry-After`.
- Turnstile protects configured public forms.
- Additional endpoint coverage/adjustments tracked in `docs/TODO.md`.

## Notes

- Auth schema is CLI-generated (`pnpm auth:schema`); app schema/migrations are managed separately (see `docs/database.md`).
- `node:crypto` scrypt is not relied on for cross-runtime compatibility.
