CREATE TABLE `calendar_series_assignment` (
	`uid` text PRIMARY KEY NOT NULL,
	`task_id` integer,
	`account_id` integer,
	FOREIGN KEY (`task_id`) REFERENCES `task`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `block` ADD `calendar_assignment_override` integer DEFAULT false NOT NULL;