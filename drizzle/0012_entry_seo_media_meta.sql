ALTER TABLE `entry` ADD `excerpt` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `entry` ADD `meta_description` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `entry` ADD `noindex` integer DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE `entry` ADD `publish_at` integer;
--> statement-breakpoint
ALTER TABLE `entry` ADD `og_image_id` text;
--> statement-breakpoint
ALTER TABLE `media` ADD `caption` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `media` ADD `credit` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `media` ADD `focal_x` real;
--> statement-breakpoint
ALTER TABLE `media` ADD `focal_y` real;
