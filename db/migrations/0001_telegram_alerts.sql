CREATE TABLE `telegram_links` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chain` enum('solana','ethereum') NOT NULL,
	`owner_address` varchar(128) NOT NULL,
	`link_code` varchar(64) NOT NULL,
	`code_expires_at` timestamp NOT NULL,
	`chat_id` varchar(32),
	`linked_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `telegram_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `telegram_link_code_unique` UNIQUE(`link_code`)
);
--> statement-breakpoint
ALTER TABLE `alerts` ADD `notified_at` timestamp;--> statement-breakpoint
CREATE INDEX `telegram_owner_idx` ON `telegram_links` (`chain`,`owner_address`);