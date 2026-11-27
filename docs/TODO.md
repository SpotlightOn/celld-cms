# TODO

Roadmap to a stable, flexible CMS baseline. Grouped by area; keep items small and check off when done.

## Done
- [x] Generic `content_type` / `entry` model, hierarchy (`parentId`/`weight`), canonical/flat URLs, admin List|Tree with save, React Admin SPA (history routing), Puck block rendering and tokenized `pb-*` styles.
- [x] Blog archive with universal server pagination; sitemap; RSS feed for posts (`/feed.xml`); `robots.txt`.
- [x] Canonical/OG/Twitter/meta, JSON-LD (WebPage/BlogPosting), session-aware cache + security headers, basic a11y (skip link/landmark, breadcrumbs for nested entries), 404/error improvements, entry input validation hardening.
- [x] **Preview:** auth-only `/preview/:type/:id` (editor access), renders saved state including unpublished/scheduled, `noindex,nofollow`.
- [x] **Entry SEO/excerpt/scheduling (schema + backend/API + editor + render):** `excerpt`, `meta_description`, `noindex`, `publish_at`, `og_image_id`; effective visibility `published && (publish_at is null or <= now)`; meta/OG/robots/JSON-LD fallbacks; sitemap/feed/search/listings respect visibility and exclude `noindex`; excerpt used in feed descriptions.
- [x] **Revisions/history:** `entry_revision` table, snapshots on create/update, list/restore API and editor UI.
- [x] **Media metadata (storage/API/UI + basic render):** `caption`, `credit`, `focal_x`, `focal_y`; admin create/edit fields; focal point applied (`object-position`) in teaser/blog thumbnails.
- [x] **Search (basic, extensible):** `/search` + `GET /api/search?q=` with `LIKE` over title/slug/excerpt/meta description, published/indexable entries only.
- [x] **Rate limiting:** fixed-window D1-backed limits on contact/form submits and `POST /api/auth/*`.
- [x] **Docs/README:** consolidated roadmap in `docs/TODO.md`; README slim overview; core docs updated (`routing`, `cms`, `database`, `deployment`, `testing`, `auth`).

## Content model & dynamic types
- [ ] **Fully dynamic content types:** CRUD for `content_type` (incl. `config` schema, validation, system-type rules) and automatic admin menu/resources/editor/routes/UI per type derived from DB configuration. Current: read-only `/admin/content-types`, fixed `pages`/`posts` resources plus generic `/api/entries`.
- [ ] Per-type field definitions and validation driven by `content_type.config` (beyond fixed fields/body).

## Entry SEO & metadata (schema + admin + render)
> Storage approach: dedicated `entry` columns for fields the system queries/reasons about (excerpt, meta description, noindex, publish scheduling, OG image ref); keep Puck body and type-specific extras in `entry.data` JSON.
- [ ] **Excerpt:** add `excerpt` field (plain-text textarea in editor, like WordPress) stored as a dedicated column; use in feeds, listings/teasers, and meta fallbacks when set.
- [ ] **Meta description:** `meta_description` column + editor field; render `<meta name="description">`/OG description (fallback: excerpt → title/site).
- [ ] **Social/OG image:** configurable OG image (reuse `thumbnailId` or separate `og_image_id`); render `og:image`/`twitter:image` with absolute URL.
- [ ] **Search engine visibility:** per-entry `noindex` flag (`robots` meta / exclude from sitemap/feed as appropriate).
- [ ] **Canonical override:** optional per-entry canonical URL (advanced); default remains computed canonical.
- [ ] **Structured data:** JSON-LD (`WebPage` for pages, `Article/BlogPosting` for posts) using title, description/excerpt, dates, image, canonical.

## Editorial workflow
- [x] **Preview:** `/preview/:type/:id` (editor access), noindex.
- [x] **Scheduled publishing:** `publish_at` + effective visibility in admin/public queries, sitemap/feed/search/rendering.
- [x] **Revisions/history:** `entry_revision` snapshots on save, list/restore API and editor UI (migration `0013`); keeps latest 3 revisions per entry.
- [ ] **Revision UX/policy:** richer diff/compare UI, author display names, configurable retention if needed.
- [ ] **Unpublish/expiry:** optional `unpublish_at`/expiry semantics if needed.

## Media
- [x] **Metadata storage/API/UI:** `caption`, `credit`, `focal_x`, `focal_y` (migration `0012`), admin create/edit fields.
- [x] **Focal point in thumbnails:** applied via `object-position` in teaser/blog card images.
- [x] **Captions/credit in Puck image output:** `Image` block supports caption/credit and renders `<figure>/<figcaption>` in editor and server output when provided.
- [x] **Visual focal-point picker:** click-to-set focal point in media editor preview (with numeric inputs as fallback).
- [ ] **Library UX:** search/filter improvements, organization, clearer selection states.
- [ ] **Maintenance:** orphan/unused media awareness and cleanup policy (non-destructive by default).

## Discovery & navigation
- [x] **Feed:** RSS for posts at `/feed.xml` (includes excerpt when set).
- [x] **Search:** `/search` + `GET /api/search?q=` (`LIKE` over title/slug/excerpt/meta description, published/indexable only) with result snippets from excerpt/meta description.
- [x] **Breadcrumbs:** rendered on content pages (including top-level `Home > Title`).
- [x] **Structured data:** BreadcrumbList JSON-LD emitted alongside page/post JSON-LD when breadcrumbs are present.
- [ ] **Feeds/search refinements:** Atom/per-type feeds, fuller feed content options, FTS5/body search, ranking/highlighting improvements.
- [ ] **Breadcrumbs refinements:** optional breadcrumb suppression rules per context if needed.

## Security, quality, ops
- [x] **Rate limiting (baseline):** contact/form submits and `POST /api/auth/*` (D1 fixed-window, 429 + Retry-After on covered routes); current limits/windows documented in `docs/auth.md`.
- [ ] **Rate limiting coverage:** review and extend to other abuse-prone/sensitive endpoint classes as needed; tune limits per class.
- [ ] **Accessibility:** full pass — focus order/visibility, labels and error announcements, keyboard navigation (menus/dialogs), contrast, semantics in public pages and admin/Puck previews. Baseline improvements added: global `:focus-visible` outline, live status/alert regions for contact/form messages, submenu toggle label updates on open/close.
- [ ] **i18n preparation (single language now):** centralize UI strings/messages, keep content/code language rules, structure for future locales without multilingual content model. Baseline: `src/lib/ui-strings.ts` added and key public strings (layout, search, contact/form) migrated.
- [ ] **API hardening:** consistent validation/error shapes, stricter per-field rules across APIs, ownership/permission checks audited.
- [ ] **Caching/perf:** ETags/edge caching/purge strategy for public content while preserving session correctness.

## Documentation (./docs, README as overview)
- [x] **README:** concise overview/quick start linking to `./docs/*`.
- [x] **Core docs updated:** routing, CMS, database, deployment, testing, auth reflect current features (SEO/scheduling, preview, revisions, search/feed/sitemap, visibility, media meta, rate limiting baseline).
- [x] **Runbooks:** `docs/runbooks/backup-restore.md`, `docs/runbooks/migrations-d1.md`, `docs/runbooks/environments-secrets.md`, `docs/runbooks/troubleshooting.md`.
- [ ] **Further consolidation:** deeper guides (media workflows, Puck block authoring, admin operations), remove remaining duplication/stale notes.

## Initial commit readiness
- [ ] **Curate git snapshot:** resolve `AM`/`AD` so index matches intended worktree; stage intended untracked source/docs/tests/migrations/assets (currently many `??`, incl. `src/lib/ui-strings.ts`, `docs/runbooks/`, `docs/screenshot.avif`, `docs/TODO.md`, `drizzle/0007...0013_*`, public assets, new `src/web/*`/`src/lib/*`/tests).
- [ ] **Remove staged test artifacts:** unstage `test-results/.last-run.json` and `test-results/editor-.../error-context.md`; add `test-results/` to `.gitignore` if appropriate.
- [ ] **Review tooling dirs before commit:** `.agents/`, `.crush/`, `.github/` currently untracked — include only if intentional; otherwise ignore.
- [ ] **Pre-commit checks:** verify no secrets tracked (`.dev.vars` ignored, `.dev.vars.example` ok); review `git status`, `git diff --cached`, `git diff`; run `pnpm build:client && pnpm typecheck && pnpm test`; commit only on explicit request.
