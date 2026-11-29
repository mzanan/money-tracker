CREATE UNIQUE INDEX `sheet_imports_owner_uniq` ON `sheet_imports` (`user_id`,`id`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_ledger_external_ids` (
	`user_id` text NOT NULL,
	`origin` text NOT NULL,
	`external_id` text NOT NULL,
	`transaction_id` text NOT NULL,
	PRIMARY KEY(`user_id`, `origin`, `external_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`,`transaction_id`) REFERENCES `ledger_transactions`(`user_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_ledger_external_ids`("user_id", "origin", "external_id", "transaction_id") SELECT "user_id", "origin", "external_id", "transaction_id" FROM `ledger_external_ids`;--> statement-breakpoint
DROP TABLE `ledger_external_ids`;--> statement-breakpoint
ALTER TABLE `__new_ledger_external_ids` RENAME TO `ledger_external_ids`;--> statement-breakpoint
CREATE INDEX `ledger_external_ids_transaction_idx` ON `ledger_external_ids` (`transaction_id`);--> statement-breakpoint
CREATE TABLE `__new_sheet_import_rows` (
	`id` text PRIMARY KEY NOT NULL,
	`import_id` text NOT NULL,
	`user_id` text NOT NULL,
	`sheet` text NOT NULL,
	`row` integer NOT NULL,
	`status` text NOT NULL,
	`step` text,
	`reason` text,
	`external_id` text,
	`matched_transaction_id` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`,`import_id`) REFERENCES `sheet_imports`(`user_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_sheet_import_rows`("id", "import_id", "user_id", "sheet", "row", "status", "step", "reason", "external_id", "matched_transaction_id") SELECT "id", "import_id", "user_id", "sheet", "row", "status", "step", "reason", "external_id", "matched_transaction_id" FROM `sheet_import_rows`;--> statement-breakpoint
DROP TABLE `sheet_import_rows`;--> statement-breakpoint
ALTER TABLE `__new_sheet_import_rows` RENAME TO `sheet_import_rows`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `sheet_import_rows_import_idx` ON `sheet_import_rows` (`import_id`);
