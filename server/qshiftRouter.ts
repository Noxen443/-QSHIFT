import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, inArray, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { alerts, authChallenges, serviceEvents, vaults } from "../db/schema.js";
import { createRouter, publicQuery } from "./middleware.js";
import { getDb } from "./queries/connection.js";
import { challengeMessage, newNonce, verifyWalletSignature } from "./services/auth.js";
import { deploymentStatus } from "./services/config.js";
import { readEthereumWallet, readSolanaWallet, validAddress } from "./services/rpc.js";
import { readVaultStatus } from "./services/sync.js";
import { BurnNotFoundError, BurnRejectedError } from "../contracts/elysium.js";
import { readQshiftToken, verifyQshiftBurn } from "./services/token.js";
import { verifyEthereumVault, verifySolanaVault } from "./services/verify.js";

const chainSchema = z.enum(["solana", "ethereum"]);
const hashSchema = z.string().regex(/^0x[a-fA-F0-9]{64}$/);
// Elysium transaction hashes are stored lowercase so the unique index on
// service_events.payment_tx_hash also catches a resubmission in other casing.
const burnTxHashSchema = z.string().trim().regex(/^0x[a-fA-F0-9]{64}$/).transform((value) => value.toLowerCase());
const ownerInput = z.object({ chain: chainSchema, address: z.string().trim().min(32).max(128) });
const monitoringInput = ownerInput.extend({
  vaultAddress: z.string().trim().min(32).max(128),
  enabled: z.boolean(),
});

// Maps burn verification failures to codes the browser can act on:
// NOT_FOUND = not visible on Elysium yet, keep the hash and retry;
// UNPROCESSABLE_CONTENT = this transaction will never qualify, forget it.
async function checkBurn(txHash: string, vault: typeof vaults.$inferSelect) {
  try {
    return await verifyQshiftBurn({ txHash: txHash as `0x${string}`, vaultChain: vault.chain, vaultAddress: vault.vaultAddress });
  } catch (error) {
    if (error instanceof BurnNotFoundError) throw new TRPCError({ code: "NOT_FOUND", message: error.message, cause: error });
    if (error instanceof BurnRejectedError) throw new TRPCError({ code: "UNPROCESSABLE_CONTENT", message: error.message, cause: error });
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Elysium could not be reached to verify the burn. Try again shortly.", cause: error });
  }
}

async function synchronizeVault(vault: typeof vaults.$inferSelect) {
  const state = await readVaultStatus(vault.chain, vault.vaultAddress);
  const status = state.closed ? ("closed" as const) : state.recoveryRequestedAt ? ("recovery" as const) : ("active" as const);
  await getDb().update(vaults).set({ status }).where(eq(vaults.id, vault.id));
  if (status === "recovery" && vault.status !== "recovery") {
    await getDb().insert(alerts).values({
      chain: vault.chain,
      ownerAddress: vault.ownerAddress,
      vaultAddress: vault.vaultAddress,
      severity: "critical",
      title: "Recovery requested",
      message: "A timed recovery was confirmed on-chain. Verify the fixed destination and review the transaction before the delay elapses.",
    });
  }
  return { vaultAddress: vault.vaultAddress, status, recoveryRequestedAt: state.recoveryRequestedAt };
}

export const qshiftRouter = createRouter({
  deploymentStatus: publicQuery.query(() => deploymentStatus()),

  tokenInfo: publicQuery.query(() => readQshiftToken()),

  scanWallet: publicQuery
    .input(z.object({ chain: chainSchema, address: z.string().trim().min(32).max(128) }))
    .query(async ({ input }) => {
      if (!validAddress(input.chain, input.address)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Enter a valid address for the selected network" });
      }
      // Only the public RPC read is reported as "network unreachable". A
      // registry (database) failure is a server problem and must surface as
      // such, otherwise an outage of the registry hides behind a misleading
      // "check the address" message.
      const chainPromise = input.chain === "ethereum" ? readEthereumWallet(input.address) : readSolanaWallet(input.address);
      const registryPromise = getDb().select().from(vaults).where(and(
        eq(vaults.chain, input.chain),
        eq(vaults.ownerAddress, input.address),
        ne(vaults.status, "closed"),
      ));
      const [chainResult, ownerVaults] = await Promise.all([
        chainPromise.then((value) => ({ ok: true as const, value }), (error: unknown) => ({ ok: false as const, error })),
        registryPromise,
      ]);
      if (!chainResult.ok) {
        throw new TRPCError({
          code: "SERVICE_UNAVAILABLE",
          message: "The network could not be reached. Check the address or try again shortly.",
          cause: chainResult.error,
        });
      }
      const chainData = chainResult.value;
      const monitoredVaults = ownerVaults.filter((vault) => vault.monitoringEnabled).length;
      const confirmedVaults = ownerVaults.length;
      const setupScore = confirmedVaults > 0 ? 75 + (monitoredVaults > 0 ? 25 : 0) : 0;
      const findings = [
        confirmedVaults > 0
          ? `${confirmedVaults} confirmed QSHIFT vault${confirmedVaults === 1 ? "" : "s"} found for this wallet.`
          : "No confirmed QSHIFT vault is linked to this wallet yet.",
        chainData.hasActivity
          ? "Public transaction activity detected. Review long-term key exposure and recovery readiness."
          : "No outgoing activity was observed in the public data checked.",
        monitoredVaults > 0
          ? "Monitoring is active for at least one confirmed vault."
          : "Monitoring is not active for the confirmed vaults found.",
      ];
      return {
        chain: input.chain,
        address: input.address,
        balance: chainData.balance,
        assetSymbol: input.chain === "ethereum" ? ("ETH" as const) : ("SOL" as const),
        accountKind: chainData.accountKind,
        hasActivity: chainData.hasActivity,
        confirmedVaults,
        monitoredVaults,
        setupScore,
        observedAt: new Date(),
        findings,
      };
    }),

  publicStats: publicQuery.query(async () => {
    const [allVaults, burns] = await Promise.all([
      getDb().select().from(vaults).where(ne(vaults.status, "closed")),
      getDb().select().from(serviceEvents).where(inArray(serviceEvents.status, ["burned", "consumed"])), 
    ]);
    const burned = burns.reduce((total, event) => total + Number(event.qshiftAmount ?? 0), 0);
    return {
      confirmedVaults: allVaults.length,
      monitoredVaults: allVaults.filter((vault) => vault.monitoringEnabled).length,
      burnedQshift: burned.toLocaleString("en-US", { maximumFractionDigits: 4 }),
      solanaVaults: allVaults.filter((vault) => vault.chain === "solana").length,
      ethereumVaults: allVaults.filter((vault) => vault.chain === "ethereum").length,
    };
  }),

  listVaults: publicQuery
    .input(z.object({ chain: chainSchema, address: z.string().trim().min(32).max(128) }))
    .query(async ({ input }) => {
      if (!validAddress(input.chain, input.address)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid owner address" });
      }
      return getDb().select().from(vaults)
        .where(and(eq(vaults.chain, input.chain), eq(vaults.ownerAddress, input.address)))
        .orderBy(desc(vaults.createdAt));
    }),

  listAlerts: publicQuery
    .input(z.object({ chain: chainSchema, address: z.string().trim().min(32).max(128) }))
    .query(async ({ input }) => {
      if (!validAddress(input.chain, input.address)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid owner address" });
      }
      return getDb().select().from(alerts)
        .where(and(eq(alerts.chain, input.chain), eq(alerts.ownerAddress, input.address)))
        .orderBy(desc(alerts.createdAt)).limit(100);
    }),

  syncVault: publicQuery
    .input(z.object({ chain: chainSchema, vaultAddress: z.string().trim().min(32).max(128) }))
    .mutation(async ({ input }) => {
      if (!validAddress(input.chain, input.vaultAddress)) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid vault address" });
      const [vault] = await getDb().select().from(vaults).where(and(eq(vaults.chain, input.chain), eq(vaults.vaultAddress, input.vaultAddress))).limit(1);
      if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "Vault is not registered" });
      return synchronizeVault(vault);
    }),

  syncMonitored: publicQuery
    .input(ownerInput)
    .mutation(async ({ input }) => {
      if (!validAddress(input.chain, input.address)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid owner address" });
      }
      const monitored = await getDb().select().from(vaults).where(and(
        eq(vaults.chain, input.chain),
        eq(vaults.ownerAddress, input.address),
        eq(vaults.monitoringEnabled, true),
        ne(vaults.status, "closed"),
      ));
      const results = [];
      for (const vault of monitored) results.push(await synchronizeVault(vault));
      return { checked: results.length, results, checkedAt: new Date() };
    }),

  listMonitoringCredits: publicQuery
    .input(ownerInput)
    .query(async ({ input }) => {
      if (!validAddress(input.chain, input.address)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid owner address" });
      }
      const ownedVaults = await getDb().select({ vaultAddress: vaults.vaultAddress }).from(vaults).where(and(
        eq(vaults.chain, input.chain),
        eq(vaults.ownerAddress, input.address),
      ));
      if (ownedVaults.length === 0) return [];
      return getDb().select().from(serviceEvents).where(and(
        eq(serviceEvents.chain, input.chain),
        eq(serviceEvents.eventType, "monitoring"),
        inArray(serviceEvents.vaultAddress, ownedVaults.map((vault) => vault.vaultAddress)),
      )).orderBy(desc(serviceEvents.createdAt)).limit(100);
    }),

  // Registers a confirmed QSHIFT burn on Elysium as a one-time monitoring
  // credit for one vault, on Ethereum or Solana. The vault is named inside the
  // burn transaction itself (see contracts/elysium.ts), so the burner can be
  // any EVM wallet and a burn cannot be redirected to another vault. Spending
  // the credit still needs the vault owner's signature (setMonitoring).
  recordBurn: publicQuery
    .input(z.object({
      chain: chainSchema,
      address: z.string().trim().min(32).max(128),
      vaultAddress: z.string().trim().min(32).max(128),
      txHash: burnTxHashSchema,
    }))
    .mutation(async ({ input }) => {
      if (!validAddress(input.chain, input.address) || !validAddress(input.chain, input.vaultAddress)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid wallet or vault address" });
      }
      if (!deploymentStatus().qshiftToken) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The official QSHIFT token is not configured yet" });
      }
      const [vault] = await getDb().select().from(vaults).where(and(
        eq(vaults.chain, input.chain),
        eq(vaults.vaultAddress, input.vaultAddress),
        eq(vaults.ownerAddress, input.address),
      )).limit(1);
      if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "The burn must belong to one of your confirmed vaults" });
      const [existing] = await getDb().select().from(serviceEvents).where(eq(serviceEvents.paymentTxHash, input.txHash)).limit(1);
      if (existing) {
        if (existing.chain !== input.chain || existing.vaultAddress !== vault.vaultAddress || existing.eventType !== "monitoring") {
          throw new TRPCError({ code: "CONFLICT", message: "This transaction is already assigned to another service" });
        }
        if (existing.status === "recorded") {
          // Verified earlier but not final then. Check everything again on the
          // finalized chain: a sequencer reorg could have changed the outcome.
          const burn = await checkBurn(input.txHash, vault);
          if (burn.finalized) {
            await getDb().update(serviceEvents).set({ status: "burned", qshiftAmount: burn.amount }).where(and(
              eq(serviceEvents.id, existing.id),
              eq(serviceEvents.status, "recorded"),
            ));
            return { ok: true as const, status: "burned" as const, txHash: input.txHash };
          }
        }
        return { ok: true as const, status: existing.status, txHash: input.txHash };
      }
      const burn = await checkBurn(input.txHash, vault);
      try {
        await getDb().insert(serviceEvents).values({
          chain: vault.chain,
          eventType: "monitoring",
          vaultAddress: vault.vaultAddress,
          paymentTxHash: input.txHash,
          burnTxHash: input.txHash,
          qshiftAmount: burn.amount,
          // "recorded": verified, waiting for Elysium finality; "burned": spendable.
          status: burn.finalized ? "burned" : "recorded",
        });
      } catch (error) {
        const [raced] = await getDb().select().from(serviceEvents).where(eq(serviceEvents.paymentTxHash, input.txHash)).limit(1);
        if (!raced || raced.chain !== vault.chain || raced.vaultAddress !== vault.vaultAddress) throw error;
        return { ok: true as const, status: raced.status, txHash: input.txHash };
      }
      return { ok: true as const, status: burn.finalized ? ("burned" as const) : ("recorded" as const), txHash: input.txHash };
    }),

  requestChallenge: publicQuery
    .input(monitoringInput)
    .mutation(async ({ input }) => {
      if (!validAddress(input.chain, input.address) || !validAddress(input.chain, input.vaultAddress)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid wallet or vault address" });
      }
      const [vault] = await getDb().select().from(vaults).where(and(
        eq(vaults.chain, input.chain),
        eq(vaults.vaultAddress, input.vaultAddress),
        eq(vaults.ownerAddress, input.address),
      )).limit(1);
      if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "Only the vault owner can change monitoring" });
      const nonce = newNonce();
      const action = `monitoring:${input.enabled ? "enable" : "disable"}:${input.vaultAddress}`;
      const expiresAt = new Date(Date.now() + 5 * 60_000);
      await getDb().insert(authChallenges).values({
        chain: input.chain,
        address: input.address,
        nonce,
        action,
        expiresAt,
      });
      return { nonce, message: challengeMessage({ chain: input.chain, address: input.address, action, nonce }), expiresAt };
    }),

  setMonitoring: publicQuery
    .input(monitoringInput.extend({
      nonce: z.string().regex(/^[a-f0-9]{48}$/),
      signature: z.string().trim().min(128).max(160),
      burnTxHash: burnTxHashSchema.optional(),
    }))
    .mutation(async ({ input }) => {
      const action = `monitoring:${input.enabled ? "enable" : "disable"}:${input.vaultAddress}`;
      const [challenge] = await getDb().select().from(authChallenges).where(and(
        eq(authChallenges.nonce, input.nonce),
        eq(authChallenges.chain, input.chain),
        eq(authChallenges.address, input.address),
        eq(authChallenges.action, action),
        isNull(authChallenges.usedAt),
      )).limit(1);
      if (!challenge || challenge.expiresAt.getTime() <= Date.now()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This authorization expired or was already used. Request a new signature." });
      }
      const valid = await verifyWalletSignature({
        chain: input.chain,
        address: input.address,
        message: challengeMessage({ chain: input.chain, address: input.address, action, nonce: input.nonce }),
        signature: input.signature,
      });
      if (!valid) throw new TRPCError({ code: "UNAUTHORIZED", message: "The wallet signature is invalid" });
      if (input.enabled && !deploymentStatus().qshiftToken) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The official QSHIFT token is not configured yet" });
      }
      if (input.enabled && !input.burnTxHash) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A verified QSHIFT burn is required to activate monitoring" });
      }

      return getDb().transaction(async (tx) => {
        const consumed = await tx.update(authChallenges).set({ usedAt: new Date() }).where(and(
          eq(authChallenges.id, challenge.id),
          isNull(authChallenges.usedAt),
          gt(authChallenges.expiresAt, new Date()),
        ));
        const header = Array.isArray(consumed) ? consumed[0] : consumed;
        if (!("affectedRows" in header) || header.affectedRows !== 1) {
          throw new TRPCError({ code: "CONFLICT", message: "This authorization was already used" });
        }
        const [vault] = await tx.select().from(vaults).where(and(
          eq(vaults.chain, input.chain),
          eq(vaults.vaultAddress, input.vaultAddress),
          eq(vaults.ownerAddress, input.address),
        )).limit(1);
        if (!vault) throw new TRPCError({ code: "NOT_FOUND", message: "Vault not found for this owner" });
        if (input.enabled) {
          const [credit] = await tx.select().from(serviceEvents).where(and(
            eq(serviceEvents.paymentTxHash, input.burnTxHash!),
            eq(serviceEvents.chain, input.chain),
            eq(serviceEvents.eventType, "monitoring"),
            eq(serviceEvents.vaultAddress, input.vaultAddress),
            eq(serviceEvents.status, "burned"),
          )).limit(1);
          if (!credit) throw new TRPCError({ code: "BAD_REQUEST", message: "The QSHIFT burn is not registered or was already consumed" });
          const used = await tx.update(serviceEvents).set({ status: "consumed" }).where(and(
            eq(serviceEvents.id, credit.id),
            eq(serviceEvents.status, "burned"),
          ));
          const usedHeader = Array.isArray(used) ? used[0] : used;
          if (!("affectedRows" in usedHeader) || usedHeader.affectedRows !== 1) {
            throw new TRPCError({ code: "CONFLICT", message: "This monitoring burn was already consumed" });
          }
        }
        await tx.update(vaults).set({ monitoringEnabled: input.enabled }).where(eq(vaults.id, vault.id));
        return { ok: true as const, enabled: input.enabled, vaultAddress: input.vaultAddress };
      });
    }),

  registerVault: publicQuery
    .input(z.object({
      chain: chainSchema,
      ownerAddress: z.string().trim().min(32).max(128),
      recoveryAddress: z.string().trim().min(32).max(128),
      vaultAddress: z.string().trim().min(32).max(128),
      commitmentHash: hashSchema,
      vaultSalt: hashSchema,
      recoveryDelaySeconds: z.number().int().min(300).max(31_536_000),
      activationTxHash: z.string().trim().min(32).max(128),
    }).superRefine((input, context) => {
      for (const [field, value] of [["ownerAddress", input.ownerAddress], ["recoveryAddress", input.recoveryAddress], ["vaultAddress", input.vaultAddress]] as const) {
        if (!validAddress(input.chain, value)) context.addIssue({ code: "custom", path: [field], message: "Invalid address" });
      }
    }))
    .mutation(async ({ input }) => {
      try {
        const [existing] = await getDb().select().from(vaults).where(eq(vaults.vaultAddress, input.vaultAddress)).limit(1);
        if (existing) {
          const matches = existing.chain === input.chain
            && existing.ownerAddress.toLowerCase() === input.ownerAddress.toLowerCase()
            && existing.recoveryAddress.toLowerCase() === input.recoveryAddress.toLowerCase()
            && existing.commitmentHash.toLowerCase() === input.commitmentHash.toLowerCase()
            && existing.recoveryDelaySeconds === input.recoveryDelaySeconds
            && existing.activationTxHash === input.activationTxHash;
          if (!matches) throw new Error("This vault address is already registered with different parameters");
          return { ok: true as const, vaultAddress: input.vaultAddress };
        }
        if (input.chain === "ethereum") {
          await verifyEthereumVault({
            owner: input.ownerAddress,
            vault: input.vaultAddress,
            recovery: input.recoveryAddress,
            commitment: input.commitmentHash,
            delaySeconds: input.recoveryDelaySeconds,
            txHash: input.activationTxHash,
          });
        } else {
          await verifySolanaVault({
            owner: input.ownerAddress,
            vault: input.vaultAddress,
            recovery: input.recoveryAddress,
            commitment: input.commitmentHash,
            delaySeconds: input.recoveryDelaySeconds,
            txHash: input.activationTxHash,
            salt: input.vaultSalt,
          });
        }
        await getDb().insert(vaults).values({
          chain: input.chain,
          ownerAddress: input.ownerAddress,
          recoveryAddress: input.recoveryAddress,
          vaultAddress: input.vaultAddress,
          commitmentHash: input.commitmentHash,
          recoveryDelaySeconds: input.recoveryDelaySeconds,
          activationTxHash: input.activationTxHash,
          status: "active",
        });
        return { ok: true as const, vaultAddress: input.vaultAddress };
      } catch (error) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error instanceof Error ? error.message : "Vault verification failed",
        });
      }
    }),
});
