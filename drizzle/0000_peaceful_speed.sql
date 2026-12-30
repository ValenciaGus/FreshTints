CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`vehicle` text NOT NULL,
	`coverage` text NOT NULL,
	`shade` text NOT NULL,
	`date` text NOT NULL,
	`time` text NOT NULL,
	`notes` text NOT NULL,
	`reference` text NOT NULL,
	`internal` text NOT NULL,
	`status` text NOT NULL,
	`history` text NOT NULL,
	`created` integer NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reserved_start` ON `appointments` (`date`,`time`) WHERE status IN ('Approved','Rescheduled');--> statement-breakpoint
CREATE TABLE `team` (
	`email` text PRIMARY KEY NOT NULL,
	`role` text NOT NULL,
	`created` integer NOT NULL
);
