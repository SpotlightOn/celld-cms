# Routing

Routes are declared in code (Hono). `src/web/index.ts` mounts the manifest; each area under `src/web/<area>/` exports `Route` entries (`{ path, method, handler, access }`).

## Public routes

| Path | Purpose |
| --- | --- |
| `/` | Configured home page entry when `settings.home` resolves to a published, effectively visible page; otherwise starter home |
| `/page/*` | Public `page` entry (flat or hierarchical slug path) |
| `/post/*` | Public `post` entry |
| `/entry/:type/*` | Generic public entry route (`/entry/page/*`, `/entry/post/*` redirect to canonical routes) |
| `/search` | Basic site search (`?q=`), server-rendered results |
| `/feed.xml` | RSS feed for published posts |
| `/sitemap.xml` | XML sitemap (pages + posts, excludes `noindex` and configured home duplicate) |
| `/contact` | Contact form (CMS-backed page/content where configured) |
| `/media/file/:key` | Public media file from R2 |
| `/hi` | Emoji list demo page |
| `/login`, `/register`, `/verify`, `/account`, `/logout` | Auth/account pages |

Public content visibility: `published && (publish_at is null or <= now)` and `noindex` excluded from sitemap/feed/search/listings as applicable.

## Editor/admin routes

| Path | Purpose |
| --- | --- |
| `/admin`, `/admin/*` | React Admin SPA (history routing, basename `/admin`) |
| `/editor`, `/editor/*` | Same SPA (basename `/editor`) |
| `/preview/:type/:id` | Auth-only preview (`editorAccess`) for saved entries, including unpublished/scheduled; `noindex,nofollow` |

SPA shell: `src/web/admin-spa.tsx`. Client router: `src/client/admin/routerProvider.tsx` (`createBrowserRouter`).

## API routes

APIs are mounted via the web manifest (`src/web/api/index.ts`); auth API is mounted in `src/app.ts`. Access varies by endpoint (public, authenticated, `editorAccess`, admin).

Key groups: `/api/auth/*` (Better Auth), `/api/pages`, `/api/posts`, `/api/entries` (incl. revisions), `/api/content-types`, `/api/media`, `/api/taxonomies`, `/api/terms`, `/api/menus`, `/api/menu-items`, `/api/settings`, `/api/users`, `/api/me`, `/api/profile`, `/api/search`, `/api/contact`, `/api/form`.

## Views, layout, assets

- Views in `src/web/<area>/.../view.tsx`, rendered via `renderPage()` (`src/layout/default.tsx`) and `renderToString()` (`src/lib/render.ts`, Hono JSX).
- Views/components avoid `Hono`/`Request`/`Response`; routes pass data.
- Static assets served by the asset layer (`public/`), cache policy in `public/_headers`.
- Component styles in `public/styles/` (BEM), page styles declared via `renderPage`.

## Adding a route

1. Add `src/web/<area>/<name>/index.ts` exporting a `Route`.
2. Add `view.tsx` / `backend.ts` as needed.
3. Register in `src/web/index.ts` or the relevant manifest.
4. Add tests.
