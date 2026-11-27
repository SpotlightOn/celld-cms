CREATE TABLE `menu` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `menu_slug_unique` ON `menu` (`slug`);--> statement-breakpoint
CREATE TABLE `menu_item` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`menu_id` integer NOT NULL,
	`parent_id` integer,
	`label` text NOT NULL,
	`type` text DEFAULT 'custom' NOT NULL,
	`url` text DEFAULT '' NOT NULL,
	`page_id` integer,
	`term_id` integer,
	`weight` integer DEFAULT 0 NOT NULL,
	`new_tab` integer DEFAULT false NOT NULL
);
