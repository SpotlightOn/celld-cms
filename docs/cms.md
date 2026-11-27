# CMS

Typed content entries in D1, edited in React Admin + Puck, rendered by Hono routes.

## Content model

- **`content_type`** (`slug`, `name`, `config` JSON). Seeded: `page`, `post`. Read-only API/UI for now.
- **`entry`**: `id`, `type`, `slug` (unique per type), `title`, `published`, `publish_at`, `created_at`, `modified_at`, `author_id`, `thumbnail_id`, `og_image_id`, `parent_id`, `weight`, `excerpt`, `meta_description`, `noindex`, `data` (JSON). Puck body in `data.body`.
  - **Hierarchy:** `parent_id`/`weight` within the same type (no self/cycles). Deleting reparents children to the deleted entry’s parent.
  - **Effective visibility:** public when `published` is true and (`publish_at` is null or <= now). Admin/editor APIs can access non-public entries per permissions.
  - **SEO fields:** `excerpt` (plain text), `meta_description`, `og_image_id` (falls back to thumbnail), `noindex` (excluded from sitemap/feed/search/listings and marked `noindex,nofollow`).
- **`entry_revision`**: snapshots on create/update (`entry_type`, `entry_id`, `snapshot` JSON, `author_id`, `created_at`) for history/restore; latest 3 revisions retained per entry.
- **Media (`media`)**: R2-backed files with metadata (`alt`, `caption`, `credit`, `focal_x`, `focal_y`, taxonomy assignments).
- **Navigation/taxonomy:** `menu`, `menu_item`, `taxonomy`, `term`, `term_assignment`. Menu items can link to entries (`entryType`/`entryId`), terms, or custom URLs.
- **Settings:** KV (`SETTINGS`), incl. `siteName`, `hierarchicalUrls`, `home`.

## URLs & routing

- `hierarchicalUrls` setting: canonical paths are hierarchical (`/page/parent/child`) when `"true"`, otherwise flat (`/page/slug`); alternate form redirects to canonical. Flat resolution remains supported.
- Public routes: `/page/*`, `/post/*`, `/entry/:type/*` (page/post variants redirect to canonical routes).
- Canonical links emitted in HTML; sitemap/feed/menus/teasers use canonical URLs.

## Editing & preview

- React Admin SPA at `/admin` and `/editor` (HTML5 history routing). Puck editor for body content (`src/client/admin/resources/entry-editor.tsx`, config in `src/client/admin/puck/config.tsx`).
- Entry fields in editor: title/slug, featured image, parent/order, publish state + `publish_at`, excerpt, meta description, noindex, social image, taxonomy terms (where configured), history (list/restore revisions).
- List/Tree views for pages/posts with explicit save for tree reordering.
- **Preview:** `/preview/:type/:id` (editor access) renders saved state including unpublished/scheduled entries, marked noindex.

## Rendering & SEO

- Puck JSON rendered server-side (`src/lib/puck/render.tsx`) with tokenized block styles (`public/styles/puck-blocks.css`). Image blocks support optional caption/credit (`<figure>/<figcaption>`).
- Meta/canonical/OG/Twitter tags, JSON-LD (`WebPage`/`BlogPosting`), robots handling, and fallbacks (meta description → excerpt → title/site).
- Dynamic blocks: teasers, child pages, blog archive (server-paginated with universal pagination), contact/form placeholders.
- Responsive image support when enabled; media focal point applied in teaser/blog thumbnails (`object-position`).

## Discovery & public APIs

- `/sitemap.xml`: published, indexable pages and posts.
- `/feed.xml`: RSS feed of recent published posts (with excerpt when available).
- `/search` and `GET /api/search?q=`: basic published-content search (title/slug/excerpt/meta description), extensible.
- Content APIs: `/api/pages`, `/api/posts`, `/api/entries`, `/api/content-types`, `/api/media`, etc. (see routing docs).

## Notes

- `data.body` stores Puck JSON (legacy DropZone `zones` migrated to slots).
- Slugs are unique per type. `/api/pages` is a compatibility layer over `entry(type='page')`.
- Apply migrations through the current sequence (incl. `0010`–`0013`).
