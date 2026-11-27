# Agent notes

- English only: identifiers, comments, UI strings, docs, commit messages. Front-end copy may be
  German only when the site itself is German — ask first.
- Layering: `web/pages/<name>/` (the routes, the view and the backend of one page) -> `components/`
  (the shell and the shared markup) -> `data/`. A page directory holds `index.ts` (the routes),
  `view.tsx` (the markup of the page) and `backend.ts` (the logic of the page, if it needs one).
  Views and `components/` may import types/components from `hono/jsx` (element type from
  `hono/jsx/jsx-runtime`) and local view helpers, never `Hono`, `Request`, or `Response`.
  Markup goes through `renderToString()` in `src/lib/render.ts`; the doctype is added by
  `components/layout.tsx`.
- JSX is configured once in `tsconfig.json` (`jsx: react-jsx`, `jsxImportSource: hono/jsx`).
  Do not introduce React or Preact; `wrangler dev`, `celld dev`, and Vitest all read it.
- Views must return synchronous strings: `renderToString()` throws on an async JSX tree. A page
  that needs data renders `<Page />` in the route with `c.html()`, which awaits.
- Styles: BEM, one block per sheet in `public/styles/` (the rules of a block never span two
  sheets), declared by the view through the `styles` prop of `renderPage()`, served by the
  asset layer (CSS requests never reach the Worker). No inline `<style>` blocks and no
  `hono/css` — its collector only survives when Hono renders the element, a stringifying view
  loses it (measured).
- Routing: the manifest pattern — each `src/web/<area>/<name>/index.ts` exports `Route { path,
  method, handler, access }`, `src/web/index.ts` mounts the array. Hono's five routers are
  matching strategies, not file routing; file-system routing would mean Honox + a Vite build,
  unverified against celld.
- The `src/web/` directory is the HTTP surface of the Worker, split by area: `home`, `contact`,
  `auth`, `admin`, `emojis`, `pages` (the content pages with a slug), `api`. A page is a
  directory with `index.ts` (the routes), `view.tsx` (the markup) and, if it has logic,
  `backend.ts`.
- `wrangler.jsonc` is also read by `celld deploy`, which accepts only a subset of Wrangler keys
  and rejects `routes` and friends. Check https://celld.dev/docs/cloudflare-compat/ before
  adding a top-level key.
- After changing `wrangler.jsonc`: `pnpm exec wrangler types`, then `pnpm typecheck`.
- Never add `@cloudflare/workers-types`; runtime types come from the generated
  `worker-configuration.d.ts`.
- Run dev servers via pnpm scripts (`pnpm dev`, `pnpm celld:dev`) so `node_modules/.bin` is on
  `PATH` — celld needs `esbuild` there.
- Never start a dev server or a watch task yourself (`pnpm dev`, `pnpm celld:dev`, `wrangler dev`,
  `celld dev`). The user runs them and owns the watch. If a check needs a running server, ask for
  one instead of starting it. One-shot commands (`pnpm build`, `pnpm build:client`, `pnpm test`)
  are fine.
- Never run a command that starts a local sandbox of the runtime (`wrangler d1 execute --local`,
  `wrangler dev`) — it shows up as a workerd process and a CPU spike. For a question about the
  local database, ask the user to run the query and to paste the result.
- Leave no background processes behind: every process the agent starts is stopped again before
  the agent ends. `wrangler` keeps an `esbuild --service` helper and a `workerd` child; killing
  the workerd alone leaves the wrangler running, and it rebuilds on every file change. Kill the
  wrangler process itself.
- Never `pkill -f <pattern>` where the pattern also matches the agent's own shell command line
  (the shell kills itself, the command ends with SIGTERM). Use a bracket in the pattern
  (`esbuild --servic[e]`) or kill by PID.
- Load `hono` and `wrangler` skills when working on Hono routes/middleware/JSX or Wrangler/celld config, dev, deploy, and bindings.
- Before finishing a change: `pnpm typecheck && pnpm test`.
- Documentation: compact, no prose. Only what the code does not say. No section for a
  self-explanatory feature, no copies of code in the docs. Ask before a new page under `docs/`.
- Route tests use `SELF.fetch` from `cloudflare:test`; page logic is tested as plain functions.
  `SELF` hits the Worker only, so static assets are checked against `pnpm dev` and
  `pnpm celld:dev`, not in Vitest.
- Playwright (`pnpm exec playwright test`) runs only when the user asks for it in the
  conversation. Never unprompted, never as a check before finishing.
- No `git commit` unless it is explicitly requested in the conversation.
