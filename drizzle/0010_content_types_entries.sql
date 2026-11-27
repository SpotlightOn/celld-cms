CREATE TABLE `content_type` (
	`slug` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`config` text DEFAULT '{}' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `entry` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`published` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`modified_at` integer NOT NULL,
	`author_id` text,
	`thumbnail_id` text,
	`data` text DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `entry_type_slug_idx` ON `entry` (`type`,`slug`);
--> statement-breakpoint
CREATE INDEX `entry_type_idx` ON `entry` (`type`);
--> statement-breakpoint
CREATE INDEX `entry_modified_at_idx` ON `entry` (`modified_at`);
--> statement-breakpoint
CREATE INDEX `entry_type_published_modified_at_idx` ON `entry` (`type`,`published`,`modified_at`);
--> statement-breakpoint
INSERT INTO `content_type` (`slug`, `name`, `config`, `created_at`, `updated_at`) VALUES
	('page', 'Page', '{"fields":[{"key":"body","type":"puck","label":"Body","required":true}],"hasPuck":true}', cast(unixepoch('subsecond') * 1000 as integer), cast(unixepoch('subsecond') * 1000 as integer)),
	('post', 'Post', '{"fields":[{"key":"body","type":"puck","label":"Body","required":true}],"hasPuck":true}', cast(unixepoch('subsecond') * 1000 as integer), cast(unixepoch('subsecond') * 1000 as integer));
--> statement-breakpoint
INSERT INTO `entry` (`id`, `type`, `slug`, `title`, `published`, `created_at`, `modified_at`, `author_id`, `thumbnail_id`, `data`)
SELECT `id`, 'page', `slug`, `title`, `published`, `created_at`, `modified_at`, `author_id`, `thumbnail_id`, json_object('body', coalesce(`content`, ''))
FROM `page`;
--> statement-breakpoint
CREATE TABLE `menu_item_new` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`menu_id` integer NOT NULL,
	`parent_id` integer,
	`label` text NOT NULL,
	`type` text DEFAULT 'custom' NOT NULL,
	`url` text DEFAULT '' NOT NULL,
	`entry_type` text,
	`entry_id` integer,
	`term_id` integer,
	`weight` integer DEFAULT 0 NOT NULL,
	`new_tab` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
INSERT INTO `menu_item_new` (`id`, `menu_id`, `parent_id`, `label`, `type`, `url`, `entry_type`, `entry_id`, `term_id`, `weight`, `new_tab`)
SELECT `id`, `menu_id`, `parent_id`, `label`, `type`, `url`,
	CASE WHEN `type` = 'page' AND `page_id` IS NOT NULL THEN 'page' ELSE NULL END,
	CASE WHEN `type` = 'page' THEN `page_id` ELSE NULL END,
	`term_id`, `weight`, `new_tab`
FROM `menu_item`;
--> statement-breakpoint
DROP TABLE `menu_item`;
--> statement-breakpoint
ALTER TABLE `menu_item_new` RENAME TO `menu_item`;
--> statement-breakpoint
DROP TABLE `page`;
