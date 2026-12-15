ALTER TABLE `todo` ADD `horizon` text;--> statement-breakpoint
UPDATE `todo` SET `horizon` = 'near' WHERE `kind` = 'reminder';
