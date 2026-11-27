CREATE TABLE `media` (
	`id` text PRIMARY KEY NOT NULL,
	`filename` text NOT NULL,
	`r2_key` text NOT NULL,
	`url` text NOT NULL,
	`mime` text,
	`size` integer,
	`uploaded_at` integer NOT NULL
);
