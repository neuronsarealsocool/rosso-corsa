CREATE TABLE `runs` (
	`player` text PRIMARY KEY NOT NULL,
	`ticket` text NOT NULL,
	`weather` text NOT NULL,
	`started` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `run_expiry` ON `runs` (`started`);--> statement-breakpoint
CREATE TABLE `scores` (
	`player` text NOT NULL,
	`weather` text NOT NULL,
	`name` text NOT NULL,
	`total` integer NOT NULL,
	`lap` integer NOT NULL,
	`posted` integer NOT NULL,
	PRIMARY KEY(`player`, `weather`)
);
--> statement-breakpoint
CREATE INDEX `results` ON `scores` (`weather`,`total`,`posted`);