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
    // Set once the scheduled check has handled the alert by e-mail (sent, or
    // nobody to send it to), so each alert is e-mailed at most once.
    notifiedAt: timestamp("notified_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    ownerIdx: index("alert_owner_idx").on(table.ownerAddress),
  }),
);

// Where a wallet's alerts are e-mailed. A row starts unconfirmed: the wallet
// signed a request and a confirmation link went to the address. Only a
// confirmed row receives alerts. One address per wallet. The confirmation
// token is stored as a SHA-256 hash, so a database leak does not hand out
// working confirmation links. The unsubscribe token is stored as is, because
// every alert e-mail must include it; it can only turn alerts off.
export const alertEmails = mysqlTable(
  "alert_emails",
  {
    id: serial("id").primaryKey(),
    chain: mysqlEnum("chain", ["solana", "ethereum"]).notNull(),
    ownerAddress: varchar("owner_address", { length: 128 }).notNull(),
    email: varchar("email", { length: 254 }).notNull(),
    confirmTokenHash: varchar("confirm_token_hash", { length: 64 }),
    confirmExpiresAt: timestamp("confirm_expires_at"),
    unsubscribeToken: varchar("unsubscribe_token", { length: 64 }).notNull(),
    confirmedAt: timestamp("confirmed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    confirmTokenUnique: uniqueIndex("alert_email_confirm_unique").on(table.confirmTokenHash),
    unsubscribeTokenUnique: uniqueIndex("alert_email_unsubscribe_unique").on(table.unsubscribeToken),
    ownerIdx: index("alert_email_owner_idx").on(table.chain, table.ownerAddress),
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
