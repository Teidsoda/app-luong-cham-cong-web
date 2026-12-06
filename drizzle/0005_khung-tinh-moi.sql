ALTER TABLE `employees` ADD COLUMN `tax_code` text;--> statement-breakpoint
ALTER TABLE `employees` ADD COLUMN `dependents_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE `employees` SET `dependents_count` = (SELECT COUNT(*) FROM `dependents` WHERE `dependents`.`employee_id` = `employees`.`id`);--> statement-breakpoint
DROP TABLE `dependents`;--> statement-breakpoint
ALTER TABLE `employees` DROP COLUMN `cccd`;
