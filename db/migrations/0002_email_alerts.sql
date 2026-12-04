CREATE TABLE `alert_emails` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chain` enum('solana','ethereum') NOT NULL,
	`owner_address` varchar(128) NOT NULL,
	`email` varchar(254) NOT NULL,
	`confirm_token_hash` varchar(64),
	`confirm_expires_at` timestamp,
	`unsubscribe_token` varchar(64) NOT NULL,
	`confirmed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alert_emails_id` PRIMARY KEY(`id`),
	CONSTRAINT `alert_email_confirm_unique` UNIQUE(`confirm_token_hash`),
	CONSTRAINT `alert_email_unsubscribe_unique` UNIQUE(`unsubscribe_token`)
);
--> statement-breakpoint
DROP TABLE `telegram_links`;--> statement-breakpoint
CREATE INDEX `alert_email_owner_idx` ON `alert_emails` (`chain`,`owner_address`);