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
CREATE TABLE `calendar_series_assignment` (
	`uid` text PRIMARY KEY NOT NULL,
	`task_id` integer,
	`account_id` integer,
	FOREIGN KEY (`task_id`) REFERENCES `task`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `block` ADD `calendar_key` text;--> statement-breakpoint
ALTER TABLE `block` ADD `calendar_detached` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `block` ADD `calendar_assignment_override` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `block_calendar_key_uq` ON `block` (`calendar_key`);