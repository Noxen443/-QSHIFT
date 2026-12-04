import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { alertEmails, authChallenges, vaults } from "../db/schema.js";
import { createRouter, publicQuery } from "./middleware.js";
import { getDb } from "./queries/connection.js";
import { affectedRows } from "./queries/result.js";
import { publicAppUrl } from "./lib/appurl.js";
import { sha256Hex } from "./lib/compare.js";
import { log } from "./lib/logger.js";
import { challengeMessage, newNonce, verifyWalletSignature } from "./services/auth.js";
import { emailConfigured, EmailApiError, maskEmail, renderEmail, sendEmail } from "./services/email.js";
import { unsubscribeByToken } from "./services/alertEmails.js";
import { validAddress } from "./services/rpc.js";

const ownerInput = z.object({ chain: z.enum(["solana", "ethereum"]), address: z.string().trim().min(32).max(128) });
const emailSchema = z.string().trim().toLowerCase().max(254).email();
const tokenSchema = z.string().trim().regex(/^[a-f0-9]{64}$/);
const CONFIRM_TTL_MS = 24 * 60 * 60_000;
const RESEND_COOLDOWN_MS = 2 * 60_000;
const CHAIN_LABEL = { ethereum: "Ethereum", solana: "Solana" } as const;

// The challenge action names the address by hash (the column is short); the
// signed message shows the address itself on its own line.
const subscribeAction = (email: string) => `email:subscribe:${sha256Hex(email).slice(0, 32)}`;
const subscribeDetail = (email: string) => `E-mail alerts to: ${email}`;
const UNSUBSCRIBE_ACTION = "email:unsubscribe";

function checkOwner(input: z.infer<typeof ownerInput>) {
  if (!validAddress(input.chain, input.address)) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid wallet address" });
}

// One confirmation e-mail per wallet every two minutes. Checked before the
// signature is asked for, and again when it arrives.
async function checkCooldown(input: z.infer<typeof ownerInput>) {
  const [recent] = await getDb().select({ id: alertEmails.id }).from(alertEmails).where(and(
    eq(alertEmails.chain, input.chain),
    eq(alertEmails.ownerAddress, input.address),
    isNull(alertEmails.confirmedAt),
    gt(alertEmails.createdAt, new Date(Date.now() - RESEND_COOLDOWN_MS)),
  )).limit(1);
  if (recent) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "A confirmation e-mail was just sent. Wait two minutes before asking for another." });
}

function requireEmail() {
  if (!emailConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "E-mail alerts are not available yet" });
}

async function newChallenge(input: z.infer<typeof ownerInput>, action: string, detail?: string) {
  const nonce = newNonce();
  await getDb().insert(authChallenges).values({
    chain: input.chain,
    address: input.address,
    nonce,
    action,
    expiresAt: new Date(Date.now() + 5 * 60_000),
  });
  return { nonce, message: challengeMessage({ chain: input.chain, address: input.address, action, nonce, detail }) };
}

// Verifies the wallet's signature over a challenge and marks the challenge
// used, atomically: a signature works once.
async function consumeChallenge(input: z.infer<typeof ownerInput> & { nonce: string; signature: string }, action: string, detail?: string) {
  const [challenge] = await getDb().select().from(authChallenges).where(and(
    eq(authChallenges.nonce, input.nonce),
    eq(authChallenges.chain, input.chain),
    eq(authChallenges.address, input.address),
    eq(authChallenges.action, action),
    isNull(authChallenges.usedAt),
  )).limit(1);
  if (!challenge || challenge.expiresAt.getTime() <= Date.now()) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "This authorization expired or was already used. Try again." });
  }
  const valid = await verifyWalletSignature({
    chain: input.chain,
    address: input.address,
    message: challengeMessage({ chain: input.chain, address: input.address, action, nonce: input.nonce, detail }),
    signature: input.signature,
  });
  if (!valid) throw new TRPCError({ code: "UNAUTHORIZED", message: "The wallet signature is invalid" });
  const consumed = await getDb().update(authChallenges).set({ usedAt: new Date() }).where(and(
    eq(authChallenges.id, challenge.id),
    isNull(authChallenges.usedAt),
    gt(authChallenges.expiresAt, new Date()),
  ));
  if (affectedRows(consumed) !== 1) throw new TRPCError({ code: "CONFLICT", message: "This authorization was already used" });
}

const signedInput = ownerInput.extend({ nonce: z.string().regex(/^[a-f0-9]{48}$/), signature: z.string().trim().min(128).max(160) });

// E-mail alerts for a wallet. Subscribing takes a wallet signature (only the
// owner decides where its alerts go) and a click on a confirmation link (only
// the mailbox owner can turn the e-mails on). Every alert e-mail carries a
// one-click unsubscribe link.
export const emailAlertsRouter = createRouter({
  status: publicQuery.input(ownerInput).query(async ({ input }) => {
    checkOwner(input);
    if (!emailConfigured()) return { available: false, confirmedEmail: null, pendingEmail: null };
    const rows = await getDb().select().from(alertEmails).where(and(
      eq(alertEmails.chain, input.chain),
      eq(alertEmails.ownerAddress, input.address),
    ));
    const confirmed = rows.find((row) => row.confirmedAt);
    const pending = rows.find((row) => !row.confirmedAt && row.confirmExpiresAt && row.confirmExpiresAt.getTime() > Date.now());
    return {
      available: true,
      confirmedEmail: confirmed ? maskEmail(confirmed.email) : null,
      pendingEmail: pending ? maskEmail(pending.email) : null,
    };
  }),

  requestSubscribe: publicQuery.input(ownerInput.extend({ email: emailSchema })).mutation(async ({ input }) => {
    checkOwner(input);
    requireEmail();
    const [owned] = await getDb().select({ id: vaults.id }).from(vaults).where(and(
      eq(vaults.chain, input.chain),
      eq(vaults.ownerAddress, input.address),
      ne(vaults.status, "closed"),
    )).limit(1);
    if (!owned) throw new TRPCError({ code: "NOT_FOUND", message: "E-mail alerts need at least one confirmed vault owned by this wallet" });
    await checkCooldown(input);
    return newChallenge(input, subscribeAction(input.email), subscribeDetail(input.email));
  }),

  subscribe: publicQuery.input(signedInput.extend({ email: emailSchema })).mutation(async ({ input, ctx }) => {
    checkOwner(input);
    requireEmail();
    await consumeChallenge(input, subscribeAction(input.email), subscribeDetail(input.email));

    await checkCooldown(input);

    const appUrl = publicAppUrl(ctx.req.headers);
    if (!appUrl) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The site address is unknown; set PUBLIC_APP_URL" });
    const confirmToken = randomBytes(32).toString("hex");
    const unsubscribeToken = randomBytes(32).toString("hex");
    // Earlier unconfirmed requests of this wallet are replaced; a confirmed
    // address keeps working until the new one is confirmed.
    await getDb().delete(alertEmails).where(and(
      eq(alertEmails.chain, input.chain),
      eq(alertEmails.ownerAddress, input.address),
      isNull(alertEmails.confirmedAt),
    ));
    const [inserted] = await getDb().insert(alertEmails).values({
      chain: input.chain,
      ownerAddress: input.address,
      email: input.email,
      confirmTokenHash: sha256Hex(confirmToken),
      confirmExpiresAt: new Date(Date.now() + CONFIRM_TTL_MS),
      unsubscribeToken,
    }).$returningId();

    const { text, html } = renderEmail({
      paragraphs: [
        `Confirm that this address should receive QSHIFT alerts for the ${CHAIN_LABEL[input.chain]} wallet ${input.address}.`,
        "You will get an e-mail when one of its monitored vaults starts a recovery or is closed. The link works once and expires in 24 hours.",
        "If you did not ask for this, ignore this e-mail: nothing will be sent to you.",
      ],
      button: { label: "Confirm e-mail alerts", url: `${appUrl}/alerts/confirm?token=${confirmToken}` },
      footer: ["QSHIFT will never ask for your recovery secret or seed phrase.", appUrl.replace(/^https:\/\//, "")],
    });
    try {
      await sendEmail({ to: input.email, subject: "Confirm your QSHIFT alerts", text, html });
    } catch (error) {
      await getDb().delete(alertEmails).where(eq(alertEmails.id, inserted.id));
      log.warn("confirmation e-mail not sent", { error: error instanceof Error ? error.message : String(error) });
      if (error instanceof EmailApiError && error.permanent) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "This e-mail address was refused. Check it and try again." });
      }
      throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "The confirmation e-mail could not be sent. Try again shortly.", cause: error });
    }
    return { pendingEmail: maskEmail(input.email) };
  }),

  // Called from the confirmation page when the person presses Confirm.
  confirm: publicQuery.input(z.object({ token: tokenSchema })).mutation(async ({ input }) => {
    const hash = sha256Hex(input.token);
    const [row] = await getDb().select().from(alertEmails).where(eq(alertEmails.confirmTokenHash, hash)).limit(1);
    if (!row || !row.confirmExpiresAt || row.confirmExpiresAt.getTime() <= Date.now()) {
      throw new TRPCError({ code: "NOT_FOUND", message: "This confirmation link expired or was already used. Ask for a new one on the Monitoring page." });
    }
    const confirmed = await getDb().update(alertEmails)
      .set({ confirmedAt: new Date(), confirmTokenHash: null, confirmExpiresAt: null })
      .where(and(eq(alertEmails.id, row.id), isNull(alertEmails.confirmedAt)));
    if (affectedRows(confirmed) !== 1) throw new TRPCError({ code: "NOT_FOUND", message: "This confirmation link was already used." });
    // One address per wallet: the newly confirmed one replaces the old one.
    await getDb().delete(alertEmails).where(and(
      eq(alertEmails.chain, row.chain),
      eq(alertEmails.ownerAddress, row.ownerAddress),
      ne(alertEmails.id, row.id),
    ));
    return { chain: row.chain, wallet: row.ownerAddress, email: maskEmail(row.email) };
  }),

  // Called from the unsubscribe page; mail apps use the one-click POST route.
  unsubscribe: publicQuery.input(z.object({ token: tokenSchema })).mutation(async ({ input }) => {
    const removed = await unsubscribeByToken(input.token);
    return { removed };
  }),

  requestUnsubscribe: publicQuery.input(ownerInput).mutation(async ({ input }) => {
    checkOwner(input);
    return newChallenge(input, UNSUBSCRIBE_ACTION);
  }),

  unsubscribeSigned: publicQuery.input(signedInput).mutation(async ({ input }) => {
    checkOwner(input);
    await consumeChallenge(input, UNSUBSCRIBE_ACTION);
    await getDb().delete(alertEmails).where(and(eq(alertEmails.chain, input.chain), eq(alertEmails.ownerAddress, input.address)));
    return { removed: true };
  }),
});
