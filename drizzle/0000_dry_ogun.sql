CREATE TABLE `contacts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`type` text NOT NULL,
	`package_number` text,
	`message` text NOT NULL,
	`created_at` text DEFAULT 'CURRENT_TIMESTAMP' NOT NULL,
	`resolved` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `packages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`tracking_id` text NOT NULL,
	`user_id` integer NOT NULL,
	`description` text NOT NULL,
	`weight` text NOT NULL,
	`status` text DEFAULT 'received_us' NOT NULL,
	`estimated_date` text,
	`received_date` text,
	`transit_date` text,
	`arrived_date` text,
	`ready_date` text,
	`delivered_date` text,
	`cost` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tracking_id_unique` ON `packages` (`tracking_id`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text,
	`password` text NOT NULL,
	`mailbox_id` text NOT NULL,
	`member_since` text DEFAULT 'CURRENT_TIMESTAMP' NOT NULL,
	`plan` text DEFAULT 'basic' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `mailbox_id_unique` ON `users` (`mailbox_id`);