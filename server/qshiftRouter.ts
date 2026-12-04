import { randomBytes } from "crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { createHash } from "crypto";
import { createRouter, publicQuery } from "./middleware.js";
import { getDb } from "./queries/connection.js";
import { alerts, authChallenges, serviceEvents, vaults } from "../db/schema.js";
import { MONITORING_BURN_QSHIFT } from "../contracts/qshift.js";
import { challengeMessage, newNonce, verifyWalletSignature } from "./services/auth.js";
import { deploymentStatus } from "./services/config.js";
import { readEthereumWallet, readSolanaWallet, validAddress } from "./services/rpc.js";
import { readVaultStatus } from "./services/sync.js";
import { readQshiftMint, verifyQshiftBurn } from "./services/token.js";
import { verifyEthereumVault, verifySolanaVault } from "./services/verify.js";

const chainSchema = z.enum(["solana", "ethereum"]);
const addressSchema = z.string().trim().min(20).max(100);
const secretHashSchema = z.string().regex(/^0x[0-9a-fA-F]{64}$/);
const commitmentSchema = z.string().regex(/^0x[0-9a-fA-F]{64}$/);

const vaultSchema = z.object({
  chain: chainSchema,
  address: addressSchema,
  ownerAddress: addressSchema,
  recoveryDestination: addressSchema,
  recoveryCommitment: commitmentSchema,
  salt: z.string().regex(/^(0x)?[0-9a-fA-F]{64}$/),
  creationTx: z.string().min(1).max(150),
});

function assertAddress(chain: "solana" | "ethereum", address: string) {
  if (!validAddress(chain, address)) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid public address for selected chain" });
}

function assertNoRecoverySecret(value: unknown) {
  if (typeof value === "object" && value !== null) {
    for (const key of Object.keys(value)) {
      if (key.toLowerCase().includes("secret") && key !== "recoveryCommitment") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Recovery secrets must never be sent to the backend" });
      }
    }
  }
}

async function requireAuthorization(input: { chain: "solana" | "ethereum"; address: string; purpose: string; nonce: string; signature: string }) {
  const db = getDb();
  const [challenge] = await db.select().from(authChallenges).where(and(eq(authChallenges.nonce, input.nonce), eq(authChallenges.chain, input.chain), eq(authChallenges.address, input.address), eq(authChallenges.purpose, input.purpose), isNull(authChallenges.usedAt))).limit(1);
  if (!challenge || challenge.expiresAt.getTime() < Date.now()) throw new TRPCError({ code: "UNAUTHORIZED", message: "Authorization challenge is invalid or expired" });
  const message = challengeMessage({ chain: challenge.chain, address: challenge.address, purpose: challenge.purpose, nonce: challenge.nonce, expiresAt: challenge.expiresAt.getTime() });
  const valid = await verifyWalletSignature({ chain: input.chain, address: input.address, message, signature: input.signature });
  if (!valid) throw new TRPCError({ code: "UNAUTHORIZED", message: "Wallet signature verification failed" });
  const consumed = await db.update(authChallenges).set({ usedAt: new Date() }).where(and(eq(authChallenges.id, challenge.id), isNull(authChallenges.usedAt)));
  if (consumed[0].affectedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: "Authorization challenge was already used" });
}

const authorizationInput = z.object({
  chain: chainSchema,
  address: addressSchema,
  purpose: z.string().min(1).max(100),
  nonce: z.string().uuid(),
  signature: z.string().min(1).max(500),
});

export const qshiftRouter = createRouter({
  deploymentStatus: publicQuery.query(() => deploymentStatus()),
  qshiftToken: publicQuery.query(() => readQshiftMint()),
  inspectWallet: publicQuery.input(z.object({ chain: chainSchema, address: addressSchema })).query(async ({ input }) => {
    assertNoRecoverySecret(input);
    assertAddress(input.chain, input.address);
    if (input.chain === "ethereum") return readEthereumWallet(input.address);
    return readSolanaWallet(input.address);
  }),
  requestChallenge: publicQuery.input(z.object({ chain: chainSchema, address: addressSchema, purpose: z.string().min(1).max(100) })).mutation(async ({ input }) => {
    assertNoRecoverySecret(input);
    assertAddress(input.chain, input.address);
    const nonce = newNonce();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await getDb().insert(authChallenges).values({ chain: input.chain, address: input.address, purpose: input.purpose, nonce, expiresAt });
    return { nonce, expiresAt: expiresAt.toISOString(), message: challengeMessage({ ...input, nonce, expiresAt: expiresAt.getTime() }) };
  }),
  publicStats: publicQuery.query(async () => {
    const db = getDb();
    const [active] = await db.select({ count: sql<number>`count(*)` }).from(vaults).where(eq(vaults.status, "active"));
    const [recovering] = await db.select({ count: sql<number>`count(*)` }).from(vaults).where(eq(vaults.status, "recovery_pending"));
    const [burned] = await db.select({ amount: sql<string>`coalesce(sum(cast(amount as decimal(65,0))),0)` }).from(serviceEvents).where(eq(serviceEvents.eventType, "monitoring_activated"));
    return { activeVaults: Number(active?.count ?? 0), recoveryPending: Number(recovering?.count ?? 0), qshiftBurned: burned?.amount ?? "0" };
  }),
  listVaults: publicQuery.input(z.object({ chain: chainSchema, ownerAddress: addressSchema, authorization: authorizationInput })).query(async ({ input }) => {
    assertNoRecoverySecret(input);
    assertAddress(input.chain, input.ownerAddress);
    await requireAuthorization({ ...input.authorization, purpose: "vault:list" });
    const db = getDb();
    return db.select({ id: vaults.id, chain: vaults.chain, address: vaults.address, recoveryDestination: vaults.recoveryDestination, status: vaults.status, monitoringEnabled: vaults.monitoringEnabled, monitoringExpiresAt: vaults.monitoringExpiresAt, recoveryRequestedAt: vaults.recoveryRequestedAt, recoveryExecuteAfter: vaults.recoveryExecuteAfter, lastSyncedAt: vaults.lastSyncedAt, createdAt: vaults.createdAt }).from(vaults).where(and(eq(vaults.chain, input.chain), eq(vaults.ownerAddress, input.ownerAddress))).orderBy(desc(vaults.createdAt)).limit(100);
  }),
  registerVault: publicQuery.input(vaultSchema).mutation(async ({ input }) => {
    assertNoRecoverySecret(input);
    assertAddress(input.chain, input.ownerAddress);
    assertAddress(input.chain, input.recoveryDestination);
    if (input.ownerAddress.toLowerCase() === input.recoveryDestination.toLowerCase()) throw new TRPCError({ code: "BAD_REQUEST", message: "Recovery destination must differ from the owner wallet" });
    const db = getDb();
    // Verify first, insert second. No user-provided recovery secret is accepted or stored.
    const address = input.chain === "ethereum"
      ? await verifyEthereumVault({ txHash: input.creationTx, owner: input.ownerAddress, recoveryDestination: input.recoveryDestination, recoveryCommitment: input.recoveryCommitment, salt: input.salt })
      : await verifySolanaVault({ txHash: input.creationTx, owner: input.ownerAddress, recoveryDestination: input.recoveryDestination, recoveryCommitment: input.recoveryCommitment, salt: input.salt });
    const recoveryCommitmentHash = createHash("sha256").update(input.recoveryCommitment.toLowerCase()).digest("hex");
    const result = await db.insert(vaults).values({ chain: input.chain, address, ownerAddress: input.ownerAddress, recoveryDestination: input.recoveryDestination, recoveryCommitmentHash, creationTx: input.creationTx, status: "active", lastSyncedAt: new Date() });
    return { id: result[0].insertId, address };
  }),
  syncVault: publicQuery.input(z.object({ vaultId: z.number().int().positive(), authorization: authorizationInput })).mutation(async ({ input }) => {
    assertNoRecoverySecret(input);
    const db = getDb();
    const [vault] = await db.select().from(vaults).where(eq(vaults.id, input.vaultId)).limit(1);
    if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "Vault not found" });
    await requireAuthorization({ ...input.authorization, purpose: "vault:sync" });
    if (input.authorization.address.toLowerCase() !== vault.ownerAddress.toLowerCase()) throw new TRPCError({ code: "FORBIDDEN", message: "Only the vault owner can sync this vault" });
    const state = await readVaultStatus(vault);
    await db.update(vaults).set({ status: state.status, recoveryRequestedAt: state.recoveryRequestedAt, recoveryExecuteAfter: state.recoveryExecuteAfter, lastSyncedAt: new Date() }).where(eq(vaults.id, vault.id));
    return state;
  }),
  syncAllVaults: publicQuery.input(z.object({ chain: chainSchema, ownerAddress: addressSchema, authorization: authorizationInput })).mutation(async ({ input }) => {
    assertNoRecoverySecret(input);
    await requireAuthorization({ ...input.authorization, purpose: "vault:sync-all" });
    const db = getDb();
    const owned = await db.select().from(vaults).where(and(eq(vaults.chain, input.chain), eq(vaults.ownerAddress, input.ownerAddress))).limit(100);
    let synced = 0;
    for (const vault of owned) {
      try {
        const state = await readVaultStatus(vault);
        await db.update(vaults).set({ status: state.status, recoveryRequestedAt: state.recoveryRequestedAt, recoveryExecuteAfter: state.recoveryExecuteAfter, lastSyncedAt: new Date() }).where(eq(vaults.id, vault.id));
        synced++;
      } catch {
        // An individual RPC failure must not fabricate a status for this vault.
      }
    }
    return { synced, total: owned.length };
  }),
  activateMonitoring: publicQuery.input(z.object({ vaultId: z.number().int().positive(), burnSignature: z.string().min(20).max(150), burnAmount: z.string().regex(/^\d+$/), authorization: authorizationInput })).mutation(async ({ input }) => {
    assertNoRecoverySecret(input);
    const db = getDb();
    const [vault] = await db.select().from(vaults).where(eq(vaults.id, input.vaultId)).limit(1);
    if (!vault || vault.chain !== "solana") throw new TRPCError({ code: "BAD_REQUEST", message: "QSHIFT monitoring activation currently requires a Solana vault" });
    await requireAuthorization({ ...input.authorization, purpose: "monitoring:activate" });
    if (input.authorization.address.toLowerCase() !== vault.ownerAddress.toLowerCase()) throw new TRPCError({ code: "FORBIDDEN", message: "Only the vault owner can activate monitoring" });
    await verifyQshiftBurn({ signature: input.burnSignature, vaultId: vault.id, expectedAmount: input.burnAmount });
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    await db.transaction(async tx => {
      await tx.execute(sql`select id from ${vaults} where id = ${vault.id} for update`);
      const existing = await tx.select({ id: serviceEvents.id }).from(serviceEvents).where(eq(serviceEvents.burnSignature, input.burnSignature)).limit(1);
      if (existing.length) throw new TRPCError({ code: "CONFLICT", message: "This burn was already used" });
      const current = await tx.select({ monitoringExpiresAt: vaults.monitoringExpiresAt }).from(vaults).where(eq(vaults.id, vault.id)).limit(1);
      const base = current[0]?.monitoringExpiresAt && current[0].monitoringExpiresAt.getTime() > Date.now() ? current[0].monitoringExpiresAt.getTime() : Date.now();
      const expiry = new Date(base + 365 * 24 * 60 * 60 * 1000);
      await tx.update(vaults).set({ monitoringEnabled: true, monitoringExpiresAt: expiry }).where(eq(vaults.id, vault.id));
      await tx.insert(serviceEvents).values({ vaultId: vault.id, chain: "solana", eventType: "monitoring_activated", burnSignature: input.burnSignature, amount: input.burnAmount, createdAt: new Date() });
      void expiresAt;
    });
    return { activated: true, monitoringExpiresAt: expiresAt.toISOString() };
  }),
  disableMonitoring: publicQuery.input(z.object({ vaultId: z.number().int().positive(), authorization: authorizationInput })).mutation(async ({ input }) => {
    const db = getDb();
    const [vault] = await db.select().from(vaults).where(eq(vaults.id, input.vaultId)).limit(1);
    if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "Vault not found" });
    await requireAuthorization({ ...input.authorization, purpose: "monitoring:disable" });
    if (input.authorization.address.toLowerCase() !== vault.ownerAddress.toLowerCase()) throw new TRPCError({ code: "FORBIDDEN", message: "Only the vault owner can disable monitoring" });
    await db.update(vaults).set({ monitoringEnabled: false, monitoringExpiresAt: null }).where(eq(vaults.id, vault.id));
    return { disabled: true };
  }),
  getAlerts: publicQuery.input(z.object({ chain: chainSchema, ownerAddress: addressSchema, authorization: authorizationInput })).query(async ({ input }) => {
    await requireAuthorization({ ...input.authorization, purpose: "alerts:list" });
    const db = getDb();
    const owned = db.select({ id: vaults.id }).from(vaults).where(and(eq(vaults.chain, input.chain), eq(vaults.ownerAddress, input.ownerAddress)));
    return db.select().from(alerts).where(sql`${alerts.vaultId} in ${owned}`).orderBy(desc(alerts.createdAt)).limit(100);
  }),
});

export const monitoringBurnAmount = MONITORING_BURN_QSHIFT;
export const deploymentAddressEntropy = () => randomBytes(32).toString("hex");
export type { secretHashSchema };
