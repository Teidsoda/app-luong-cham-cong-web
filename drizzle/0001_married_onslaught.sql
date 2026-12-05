CREATE TABLE `attendance_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`employee_id` text NOT NULL,
	`day` text NOT NULL,
	`work_value` real,
	`ot_hours` real DEFAULT 0 NOT NULL,
	`waiting_days` real DEFAULT 0 NOT NULL,
	`night_hours` real DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_emp_day_uniq` ON `attendance_entries` (`employee_id`,`day`);--> statement-breakpoint
CREATE TABLE `attendance_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`file_name` text NOT NULL,
	`imported_by` text NOT NULL,
	`report` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `attendance_months` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`locked` integer DEFAULT false NOT NULL,
	`locked_at` text,
	`locked_by` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attendance_months_month_unique` ON `attendance_months` (`month`);