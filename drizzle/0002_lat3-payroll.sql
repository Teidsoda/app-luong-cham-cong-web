CREATE TABLE `allowance_amounts` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`employee_id` text,
	`amount` integer NOT NULL,
	`from_month` text NOT NULL,
	`to_month` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `allowance_items`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `allowance_amounts_uq` ON `allowance_amounts` (`item_id`,`employee_id`,`from_month`);--> statement-breakpoint
CREATE TABLE `allowance_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`from_month` text NOT NULL,
	`to_month` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `allowance_items`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `allowance_assignments_uq` ON `allowance_assignments` (`item_id`,`employee_id`,`from_month`);--> statement-breakpoint
CREATE TABLE `allowance_items` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`taxable` integer DEFAULT 1 NOT NULL,
	`in_insurance_base` integer DEFAULT 0 NOT NULL,
	`meal_cap_applies` integer DEFAULT 0 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `allowance_items_code_unique` ON `allowance_items` (`code`);--> statement-breakpoint
CREATE TABLE `payroll_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`employee_id` text NOT NULL,
	`kind` text NOT NULL,
	`entry_date` text NOT NULL,
	`amount` integer NOT NULL,
	`note` text,
	`created_by` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `payroll_periods` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`close_count` integer DEFAULT 0 NOT NULL,
	`closed_at` text,
	`closed_by` text,
	`last_unclose_reason` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payroll_periods_month_unique` ON `payroll_periods` (`month`);--> statement-breakpoint
CREATE TABLE `payroll_slips` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`employee_id` text NOT NULL,
	`close_count` integer NOT NULL,
	`status` text DEFAULT 'current' NOT NULL,
	`data` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payroll_slips_uq` ON `payroll_slips` (`month`,`employee_id`,`close_count`);