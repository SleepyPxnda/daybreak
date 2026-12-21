ALTER TABLE `note` ADD `daily_date` text;--> statement-breakpoint
CREATE UNIQUE INDEX `note_daily_date_uq` ON `note` (`daily_date`);