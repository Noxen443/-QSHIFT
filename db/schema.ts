import {
  boolean,
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  serial,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const vaults = mysqlTable(
  "vaults",
  {
    id: serial("id").primaryKey(),
    chain: mysqlEnum("chain", ["solana", "ethereum"]).notNull(),
    ownerAddress: varchar("owner_address", { length: 128 }).notNull(),
    recoveryAddress: varchar("recovery_address", { length: 128 }).notNull(),
    vaultAddress: varchar("vault_address", { length: 128 }).notNull(),
    commitmentHash: varchar("commitment_hash", { length: 66 }).notNull(),
    recoveryDelaySeconds: int("recovery_delay_seconds", { unsigned: true }).notNull(),
    activationTxHash: varchar("activation_tx_hash", { length: 128 }).notNull(),
    status: mysqlEnum("status", ["active", "recovery", "closed"]).notNull().default("active"),
    monitoringEnabled: boolean("monitoring_enabled").notNull().default(false),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    vaultAddressUnique: uniqueIndex("vault_address_unique").on(table.vaultAddress),
    ownerIdx: index("vault_owner_idx").on(table.ownerAddress),
  }),
);

export const serviceEvents = mysqlTable(
  "service_events",
  {
    id: serial("id").primaryKey(),
    chain: mysqlEnum("chain", ["solana", "ethereum"]).notNull(),
    eventType: mysqlEnum("event_type", ["activation", "monitoring", "integration"]).notNull(),
    vaultAddress: varchar("vault_address", { length: 128 }),
    paymentTxHash: varchar("payment_tx_hash", { length: 128 }).notNull(),
    burnTxHash: varchar("burn_tx_hash", { length: 128 }),
    qshiftAmount: decimal("qshift_amount", { precision: 38, scale: 18 }),
    status: mysqlEnum("status", ["recorded", "verified", "burned", "consumed", "failed"]).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    paymentUnique: uniqueIndex("service_payment_unique").on(table.paymentTxHash),
  }),
);

export const alerts = mysqlTable(
  "alerts",
  {
    id: serial("id").primaryKey(),
    chain: mysqlEnum("chain", ["solana", "ethereum"]).notNull(),
    ownerAddress: varchar("owner_address", { length: 128 }).notNull(),
    vaultAddress: varchar("vault_address", { length: 128 }).notNull(),
    severity: mysqlEnum("severity", ["info", "warning", "critical"]).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    message: varchar("message", { length: 500 }).notNull(),
    readAt: timestamp("read_at"),
    // Set once the scheduled check has handled the alert for Telegram (sent,
    // or nobody to send it to), so each alert is pushed at most once.
    notifiedAt: timestamp("notified_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    ownerIdx: index("alert_owner_idx").on(table.ownerAddress),
  }),
);

// A wallet's Telegram alert destination. A row starts as a one-time link code,
// created after the wallet signs a challenge; it becomes a link when that code
// reaches the bot from a Telegram chat (/start <code>). One chat per wallet.
export const telegramLinks = mysqlTable(
  "telegram_links",
  {
    id: serial("id").primaryKey(),
    chain: mysqlEnum("chain", ["solana", "ethereum"]).notNull(),
    ownerAddress: varchar("owner_address", { length: 128 }).notNull(),
    linkCode: varchar("link_code", { length: 64 }).notNull(),
    codeExpiresAt: timestamp("code_expires_at").notNull(),
    chatId: varchar("chat_id", { length: 32 }),
    linkedAt: timestamp("linked_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    linkCodeUnique: uniqueIndex("telegram_link_code_unique").on(table.linkCode),
    ownerIdx: index("telegram_owner_idx").on(table.chain, table.ownerAddress),
  }),
);

export const authChallenges = mysqlTable(
  "auth_challenges",
  {
    id: serial("id").primaryKey(),
    chain: mysqlEnum("chain", ["solana", "ethereum"]).notNull(),
    address: varchar("address", { length: 128 }).notNull(),
    nonce: varchar("nonce", { length: 64 }).notNull(),
    action: varchar("action", { length: 80 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    nonceUnique: uniqueIndex("auth_nonce_unique").on(table.nonce),
  }),
);
