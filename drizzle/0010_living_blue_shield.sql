CREATE TABLE `calendar_event` (
	`key` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`start` integer NOT NULL,
	`end` integer NOT NULL,
	`title` text NOT NULL,
	`fetched_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `calendar_event_date_idx` ON `calendar_event` (`date`);--> statement-breakpoint
CREATE TABLE `calendar_exception` (
	`key` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE `block` ADD `calendar_key` text;--> statement-breakpoint
ALTER TABLE `block` ADD `calendar_detached` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `block_calendar_key_uq` ON `block` (`calendar_key`);