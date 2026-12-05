CREATE TABLE `tet_bonus_items` (
	`id` text PRIMARY KEY NOT NULL,
	`round_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`amount` integer NOT NULL,
	`paid` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`round_id`) REFERENCES `tet_bonus_rounds`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tet_bonus_items_uq` ON `tet_bonus_items` (`round_id`,`employee_id`);--> statement-breakpoint
CREATE TABLE `tet_bonus_rounds` (
	`id` text PRIMARY KEY NOT NULL,
	`year` integer NOT NULL,
	`pay_date` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tet_bonus_rounds_year_unique` ON `tet_bonus_rounds` (`year`);