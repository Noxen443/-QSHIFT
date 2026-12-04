import { createHash, timingSafeEqual } from "node:crypto";
import { and, eq, isNotNull, isNull, lte, ne } from "drizzle-orm";
import { telegramLinks } from "../../db/schema.js";
import { getDb } from "../queries/connection.js";
import { log } from "../lib/logger.js";
import { affectedRows } from "../queries/result.js";

// Telegram alerts. The bot token is the only setting (TELEGRAM_BOT_TOKEN): the
// bot's username comes from getMe, and the webhook secret is derived from the
// token. The token is never logged; errors name only the Bot API method.

const API = "https://api.telegram.org";

export function telegramToken() {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
}

// Telegram echoes this in the X-Telegram-Bot-Api-Secret-Token header of every
// webhook call, so only Telegram can post updates to the webhook route.
export function telegramWebhookSecret() {
  const token = telegramToken();
  return token ? createHash("sha256").update(`qshift:telegram-webhook:${token}`).digest("hex") : null;
}

export function safeEqual(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export class TelegramApiError extends Error {
  override name = "TelegramApiError";
  readonly status: number;
  constructor(method: string, status: number, description: string | undefined) {
    super(`Telegram ${method} failed (${status}): ${description ?? "no description"}`);
    this.status = status;
  }

  // The chat is gone or blocked the bot: the link will never work again.
  get chatUnreachable() {
    return this.status === 403 || (this.status === 400 && /chat not found|user is deactivated/i.test(this.message));
  }
}

async function callTelegram<T>(method: string, body: object): Promise<T> {
  const token = telegramToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  let response: Response;
  try {
    response = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    // A fetch error can carry the request URL, which holds the token.
    throw new Error(`Telegram ${method} could not be reached: ${error instanceof Error ? error.name : "network error"}`);
  }
  const data = (await response.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
  if (!data?.ok) throw new TelegramApiError(method, response.status, data?.description);
  return data.result as T;
}

let botUsername: string | null = null;
export async function telegramBotUsername() {
  if (!botUsername) botUsername = (await callTelegram<{ username: string }>("getMe", {})).username;
  return botUsername;
}

export function sendTelegramMessage(chatId: string, text: string) {
  return callTelegram("sendMessage", {
    chat_id: chatId,
    text,
    link_preview_options: { is_disabled: true },
  });
}

// Points the bot's webhook at this deployment. Cheap to call often: it only
// writes when the URL differs, and an instance remembers what it already set.
let webhookSetFor: string | null = null;
export async function ensureTelegramWebhook(appUrl: string | null) {
  const secret = telegramWebhookSecret();
  if (!secret || !appUrl || !appUrl.startsWith("https://")) return;
  const url = `${appUrl}/api/telegram/webhook`;
  if (webhookSetFor === url) return;
  const info = await callTelegram<{ url: string }>("getWebhookInfo", {});
  if (info.url !== url) {
    await callTelegram("setWebhook", { url, secret_token: secret, allowed_updates: ["message"] });
    log.info("telegram webhook updated", { url });
  }
  webhookSetFor = url;
}

const CHAIN_LABEL = { ethereum: "Ethereum", solana: "Solana" } as const;
const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

const HELP = [
  "QSHIFT alerts bot.",
  "To link a wallet, open the Monitoring page on the QSHIFT site, press \"Connect Telegram\" and follow the link.",
  "/status shows the wallets linked to this chat. /stop turns all alerts off.",
  "QSHIFT will never ask for your recovery secret or seed phrase here.",
].join("\n\n");

// Handles one text message sent to the bot. Returns the reply to send.
export async function handleTelegramText(chatId: string, text: string): Promise<string> {
  const [rawCommand, argument] = text.trim().split(/\s+/, 2);
  const command = rawCommand.toLowerCase().replace(/@\w+$/, "");
  const db = getDb();

  if (command === "/start" && argument) {
    if (!/^[a-f0-9]{32}$/.test(argument)) return "This link is not valid. Create a new one on the QSHIFT Monitoring page.";
    const [pending] = await db.select().from(telegramLinks).where(eq(telegramLinks.linkCode, argument)).limit(1);
    if (!pending || pending.chatId || pending.codeExpiresAt.getTime() <= Date.now()) {
      return "This link expired or was already used. Create a new one on the QSHIFT Monitoring page.";
    }
    const claimed = await db.update(telegramLinks).set({ chatId, linkedAt: new Date() }).where(and(
      eq(telegramLinks.id, pending.id),
      isNull(telegramLinks.chatId),
    ));
    if (affectedRows(claimed) !== 1) return "This link was already used. Create a new one on the QSHIFT Monitoring page.";
    // One chat per wallet: the new link replaces the previous one and any other
    // pending code of the same wallet.
    await db.delete(telegramLinks).where(and(
      eq(telegramLinks.chain, pending.chain),
      eq(telegramLinks.ownerAddress, pending.ownerAddress),
      ne(telegramLinks.id, pending.id),
    ));
    return [
      `Alerts are on for the ${CHAIN_LABEL[pending.chain]} wallet ${short(pending.ownerAddress)}.`,
      "You will get a message here when one of its monitored vaults starts a recovery or is closed.",
      "Send /stop to turn alerts off.",
    ].join("\n\n");
  }

  if (command === "/stop") {
    const links = await db.select({ id: telegramLinks.id }).from(telegramLinks).where(eq(telegramLinks.chatId, chatId));
    await db.delete(telegramLinks).where(eq(telegramLinks.chatId, chatId));
    return links.length > 0
      ? `Alerts turned off for ${links.length} wallet${links.length === 1 ? "" : "s"}. You can link again from the QSHIFT Monitoring page.`
      : "No wallet is linked to this chat.";
  }

  if (command === "/status") {
    const links = await db.select().from(telegramLinks).where(eq(telegramLinks.chatId, chatId));
    if (links.length === 0) return "No wallet is linked to this chat.";
    return ["Wallets linked to this chat:", ...links.map((link) => `• ${CHAIN_LABEL[link.chain]} ${short(link.ownerAddress)}`)].join("\n");
  }

  return HELP;
}

export async function deleteExpiredTelegramCodes() {
  await getDb().delete(telegramLinks).where(and(
    lte(telegramLinks.codeExpiresAt, new Date()),
    // Linked rows keep their (expired) code; only unused codes are removed.
    isNull(telegramLinks.linkedAt),
  ));
}

export async function linkedTelegramChats(chain: "ethereum" | "solana", ownerAddress: string) {
  return getDb().select().from(telegramLinks).where(and(
    eq(telegramLinks.chain, chain),
    eq(telegramLinks.ownerAddress, ownerAddress),
    isNotNull(telegramLinks.chatId),
  ));
}
