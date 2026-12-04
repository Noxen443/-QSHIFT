import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { authChallenges, telegramLinks, vaults } from "../db/schema.js";
import { createRouter, publicQuery } from "./middleware.js";
import { getDb } from "./queries/connection.js";
import { affectedRows } from "./queries/result.js";
import { publicAppUrl } from "./lib/appurl.js";
import { log } from "./lib/logger.js";
import { challengeMessage, newNonce, verifyWalletSignature } from "./services/auth.js";
import { validAddress } from "./services/rpc.js";
import { ensureTelegramWebhook, linkedTelegramChats, telegramBotUsername, telegramToken } from "./services/telegram.js";

const ownerInput = z.object({ chain: z.enum(["solana", "ethereum"]), address: z.string().trim().min(32).max(128) });
const LINK_ACTION = "telegram:link";
const LINK_CODE_TTL_MS = 15 * 60_000;

function checkOwner(input: z.infer<typeof ownerInput>) {
  if (!validAddress(input.chain, input.address)) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid wallet address" });
}

function requireBot() {
  if (!telegramToken()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Telegram alerts are not available yet" });
}

// Linking a Telegram chat to a wallet takes a signature from that wallet, so
// nobody can route another wallet's alerts to their own chat. Unlinking is
// done from Telegram itself with /stop.
export const telegramRouter = createRouter({
  status: publicQuery.input(ownerInput).query(async ({ input }) => {
    checkOwner(input);
    if (!telegramToken()) return { available: false, linked: false };
    return { available: true, linked: (await linkedTelegramChats(input.chain, input.address)).length > 0 };
  }),

  requestLink: publicQuery.input(ownerInput).mutation(async ({ input }) => {
    checkOwner(input);
    requireBot();
    const [owned] = await getDb().select({ id: vaults.id }).from(vaults).where(and(
      eq(vaults.chain, input.chain),
      eq(vaults.ownerAddress, input.address),
      ne(vaults.status, "closed"),
    )).limit(1);
    if (!owned) throw new TRPCError({ code: "NOT_FOUND", message: "Telegram alerts need at least one confirmed vault owned by this wallet" });
    const nonce = newNonce();
    await getDb().insert(authChallenges).values({
      chain: input.chain,
      address: input.address,
      nonce,
      action: LINK_ACTION,
      expiresAt: new Date(Date.now() + 5 * 60_000),
    });
    return { nonce, message: challengeMessage({ chain: input.chain, address: input.address, action: LINK_ACTION, nonce }) };
  }),

  createLink: publicQuery
    .input(ownerInput.extend({ nonce: z.string().regex(/^[a-f0-9]{48}$/), signature: z.string().trim().min(128).max(160) }))
    .mutation(async ({ input, ctx }) => {
      checkOwner(input);
      requireBot();
      const [challenge] = await getDb().select().from(authChallenges).where(and(
        eq(authChallenges.nonce, input.nonce),
        eq(authChallenges.chain, input.chain),
        eq(authChallenges.address, input.address),
        eq(authChallenges.action, LINK_ACTION),
        isNull(authChallenges.usedAt),
      )).limit(1);
      if (!challenge || challenge.expiresAt.getTime() <= Date.now()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This authorization expired or was already used. Try again." });
      }
      const valid = await verifyWalletSignature({
        chain: input.chain,
        address: input.address,
        message: challengeMessage({ chain: input.chain, address: input.address, action: LINK_ACTION, nonce: input.nonce }),
        signature: input.signature,
      });
      if (!valid) throw new TRPCError({ code: "UNAUTHORIZED", message: "The wallet signature is invalid" });
      const consumed = await getDb().update(authChallenges).set({ usedAt: new Date() }).where(and(
        eq(authChallenges.id, challenge.id),
        isNull(authChallenges.usedAt),
        gt(authChallenges.expiresAt, new Date()),
      ));
      if (affectedRows(consumed) !== 1) throw new TRPCError({ code: "CONFLICT", message: "This authorization was already used" });

      let username: string;
      try {
        // The webhook must point here before the user presses Start.
        await ensureTelegramWebhook(publicAppUrl(ctx.req.headers));
        username = await telegramBotUsername();
      } catch (error) {
        log.warn("telegram bot unavailable", { error: error instanceof Error ? error.message : String(error) });
        throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Telegram could not be reached. Try again shortly.", cause: error });
      }
      const code = randomBytes(16).toString("hex");
      const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
      await getDb().insert(telegramLinks).values({
        chain: input.chain,
        ownerAddress: input.address,
        linkCode: code,
        codeExpiresAt: expiresAt,
      });
      return { url: `https://t.me/${username}?start=${code}`, expiresAt };
    }),
});
