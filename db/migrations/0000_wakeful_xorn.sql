CREATE TABLE `alerts` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chain` enum('solana','ethereum') NOT NULL,
	`owner_address` varchar(128) NOT NULL,
	`vault_address` varchar(128) NOT NULL,
	`severity` enum('info','warning','critical') NOT NULL,
	`title` varchar(160) NOT NULL,
	`message` varchar(500) NOT NULL,
	`read_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `auth_challenges` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chain` enum('solana','ethereum') NOT NULL,
	`address` varchar(128) NOT NULL,
	`nonce` varchar(64) NOT NULL,
	`action` varchar(80) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auth_challenges_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_nonce_unique` UNIQUE(`nonce`)
);
--> statement-breakpoint
CREATE TABLE `service_events` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chain` enum('solana','ethereum') NOT NULL,
	`event_type` enum('activation','monitoring','integration') NOT NULL,
	`vault_address` varchar(128),
	`payment_tx_hash` varchar(128) NOT NULL,
	`burn_tx_hash` varchar(128),
	`qshift_amount` decimal(38,18),
	`status` enum('recorded','verified','burned','consumed','failed') NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `service_payment_unique` UNIQUE(`payment_tx_hash`)
);
--> statement-breakpoint
CREATE TABLE `vaults` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`chain` enum('solana','ethereum') NOT NULL,
	`owner_address` varchar(128) NOT NULL,
	`recovery_address` varchar(128) NOT NULL,
	`vault_address` varchar(128) NOT NULL,
	`commitment_hash` varchar(66) NOT NULL,
	`recovery_delay_seconds` int unsigned NOT NULL,
	`activation_tx_hash` varchar(128) NOT NULL,
	`status` enum('active','recovery','closed') NOT NULL DEFAULT 'active',
	`monitoring_enabled` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vaults_id` PRIMARY KEY(`id`),
	CONSTRAINT `vault_address_unique` UNIQUE(`vault_address`)
);
--> statement-breakpoint
CREATE INDEX `alert_owner_idx` ON `alerts` (`owner_address`);--> statement-breakpoint
CREATE INDEX `vault_owner_idx` ON `vaults` (`owner_address`);