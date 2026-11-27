CREATE TABLE `entry_revision` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_type` text NOT NULL,
	`entry_id` integer NOT NULL,
	`snapshot` text NOT NULL,
	`author_id` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `entry_revision_entry_idx` ON `entry_revision` (`entry_type`,`entry_id`);
--> statement-breakpoint
CREATE INDEX `entry_revision_created_at_idx` ON `entry_revision` (`created_at`);
