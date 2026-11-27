/**
 * The tables of the app.
 *
 * The tables of the auth live in `schema.ts` — the Better Auth CLI writes that
 * file and would overwrite it.
 */

import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/** A content type definition (page, post, ...). */
export const contentType = sqliteTable("content_type", {
  /** Stable type key, e.g. `page`, `post`. */
  slug: text("slug").primaryKey(),
  /** Display name. */
  name: text("name").notNull(),
  /** Type configuration (field schema, editor options) as JSON. */
  config: text("config").notNull().default("{}"),
  /** When the type was created. */
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  /** When the type was changed. */
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** One content entry (page, post, ...) of a content type. */
export const entry = sqliteTable(
  "entry",
  {
    /** The number of the entry; the admin addresses it by it. */
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Content type slug (`page`, `post`, ...). */
    type: text("type").notNull(),
    /** Slug unique within the type. */
    slug: text("slug").notNull(),
    /** Title. */
    title: text("title").notNull(),
    /** Only published entries are publicly visible. */
    published: integer("published", { mode: "boolean" }).notNull().default(false),
    /** When the entry was created. */
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    /** When the entry was changed the last time. */
    modifiedAt: integer("modified_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    /** The user who owns the entry. */
    authorId: text("author_id"),
    /** The featured image (media id). */
    thumbnailId: text("thumbnail_id"),
    /** Parent entry for hierarchy (same type); null for top-level. */
    parentId: integer("parent_id"),
    /** Sort order among siblings. */
    weight: integer("weight").notNull().default(0),
    /** Short summary for listings, feeds and meta fallbacks. */
    excerpt: text("excerpt").notNull().default(""),
    /** Search/meta description override. */
    metaDescription: text("meta_description").notNull().default(""),
    /** Hide from search engines and exclude from sitemap/feed when true. */
    noindex: integer("noindex", { mode: "boolean" }).notNull().default(false),
    /** Scheduled publish time; entry is public only when published and (publishAt is null or <= now). */
    publishAt: integer("publish_at", { mode: "timestamp_ms" }),
    /** Social/OG image (media id); falls back to thumbnail when absent. */
    ogImageId: text("og_image_id"),
    /** Type-specific field values as JSON (e.g. `{ "body": <puck> }`). */
    data: text("data").notNull().default("{}"),
  },
  (table) => [uniqueIndex("entry_type_slug_idx").on(table.type, table.slug)],
);

/** One file of the media library; the bytes live in R2. */
export const media = sqliteTable("media", {
  /** The id of the file; the admin addresses it by it. */
  id: text("id").primaryKey(),
  /** The name of the file as uploaded. */
  filename: text("filename").notNull(),
  /** The key of the object in R2. */
  r2Key: text("r2_key").notNull(),
  /** The address the file is served from. */
  url: text("url").notNull(),
  /** The type of the file, e.g. `image/png`. */
  mime: text("mime"),
  /** The size of the file in bytes. */
  size: integer("size"),
  /** The alternative text of the image. */
  alt: text("alt").notNull().default(""),
  /** Caption shown with the image where supported. */
  caption: text("caption").notNull().default(""),
  /** Credit/author of the image. */
  credit: text("credit").notNull().default(""),
  /** Focal point X (0-1, left to right). */
  focalX: real("focal_x"),
  /** Focal point Y (0-1, top to bottom). */
  focalY: real("focal_y"),
  /** When the file was uploaded. */
  uploadedAt: integer("uploaded_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** A taxonomy (vocabulary) that groups terms and can attach to entity types. */
export const taxonomy = sqliteTable("taxonomy", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Machine name, unique. */
  slug: text("slug").notNull().unique(),
  /** Display name. */
  name: text("name").notNull(),
  /** Comma-separated entity types this taxonomy applies to, e.g. `page`. */
  entityTypes: text("entity_types").notNull().default("page"),
  /** Optional description. */
  description: text("description").notNull().default(""),
});

/** A term inside a taxonomy. */
export const term = sqliteTable(
  "term",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    taxonomyId: integer("taxonomy_id").notNull(),
    /** URL/name slug, unique within the taxonomy. */
    slug: text("slug").notNull(),
    /** Display name. */
    name: text("name").notNull(),
    /** Optional description. */
    description: text("description").notNull().default(""),
    /** Parent term for hierarchy; null for top-level. */
    parentId: integer("parent_id"),
    /** Sort order. */
    weight: integer("weight").notNull().default(0),
  },
  (table) => [uniqueIndex("term_taxonomy_slug_idx").on(table.taxonomyId, table.slug)],
);

/** Assignment of a term to an entity (page, media, ...). */
export const termAssignment = sqliteTable("term_assignment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  termId: integer("term_id").notNull(),
  /** Entity type, e.g. `page`. */
  entityType: text("entity_type").notNull(),
  /** Entity id as text (pages use numbers, media uses text ids). */
  entityId: text("entity_id").notNull(),
});

/** A navigation menu. */
export const menu = sqliteTable("menu", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Machine name/slug, unique. */
  slug: text("slug").notNull().unique(),
  /** Display name. */
  name: text("name").notNull(),
  /** Optional description. */
  description: text("description").notNull().default(""),
});

/** One item of a navigation menu. */
export const menuItem = sqliteTable("menu_item", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  menuId: integer("menu_id").notNull(),
  /** Parent item for nesting; null for top-level. */
  parentId: integer("parent_id"),
  /** Label shown in the menu. */
  label: text("label").notNull(),
  /** Item type: custom link, entry, or taxonomy term. */
  type: text("type").notNull().default("custom"),
  /** URL for custom items. */
  url: text("url").notNull().default(""),
  /** Referenced entry type for entry items (e.g. `page`, `post`). */
  entryType: text("entry_type"),
  /** Referenced entry id for entry items. */
  entryId: integer("entry_id"),
  /** Referenced taxonomy term id for term items. */
  termId: integer("term_id"),
  /** Sort order. */
  weight: integer("weight").notNull().default(0),
  /** Open in new tab. */
  newTab: integer("new_tab", { mode: "boolean" }).notNull().default(false),
});

/** Snapshot revisions of content entries. */
export const entryRevision = sqliteTable("entry_revision", {
  /** Revision id. */
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Entry type slug. */
  entryType: text("entry_type").notNull(),
  /** Entry id. */
  entryId: integer("entry_id").notNull(),
  /** JSON snapshot of restorable entry fields. */
  snapshot: text("snapshot").notNull(),
  /** User who created the snapshot. */
  authorId: text("author_id"),
  /** When the snapshot was created. */
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** Fixed-window rate limit counters (atomic updates). */
export const rateLimit = sqliteTable("rate_limit", {
  /** The rate limit bucket key. */
  key: text("key").primaryKey(),
  /** Request count in the current window. */
  count: integer("count").notNull().default(0),
  /** Unix timestamp (seconds) when the window resets. */
  resetAt: integer("reset_at").notNull(),
});
