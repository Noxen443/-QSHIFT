import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { log } from "./lib/logger.js";
import { publicAppUrl } from "./lib/appurl.js";
import { checkMonitoredVaults, deleteStaleRecords, deliverPendingAlerts } from "./services/monitoring.js";
import {
  ensureTelegramWebhook,
  handleTelegramText,
  safeEqual,
  sendTelegramMessage,
  telegramWebhookSecret,
} from "./services/telegram.js";

// Routes called by machines, not by the browser: the scheduler that runs the
// monitoring checks, and Telegram delivering messages sent to the bot.
export const automation = new Hono<{ Bindings: HttpBindings }>();

const headerReader = (c: { req: { header(name: string): string | undefined } }) => ({
  get: (name: string) => c.req.header(name) ?? null,
});

// GET /api/cron/monitor with "Authorization: Bearer <CRON_SECRET>". Called
// every few minutes by an external scheduler (cron-job.org), and by Vercel
// Cron if configured, which sends the same header on its own.
automation.get("/api/cron/monitor", async (c) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return c.json({ error: "CRON_SECRET is not configured" }, 503);
  if (!safeEqual(c.req.header("authorization") ?? "", `Bearer ${secret}`)) return c.json({ error: "Unauthorized" }, 401);

  const started = Date.now();
  const appUrl = publicAppUrl(headerReader(c));
  // Answer well within 30 seconds, the request timeout of free schedulers
  // such as cron-job.org; vaults not reached are checked on the next run.
  const checks = await checkMonitoredVaults({ deadline: started + 20_000 });
  const telegram = await deliverPendingAlerts(appUrl).catch((error: unknown) => {
    log.error("telegram alert delivery failed", { error: error instanceof Error ? error.message : String(error) });
    return { sent: 0, failed: 0, configured: true, error: true };
  });
  await ensureTelegramWebhook(appUrl).catch((error: unknown) => {
    log.warn("telegram webhook not updated", { error: error instanceof Error ? error.message : String(error) });
  });
  await deleteStaleRecords().catch((error: unknown) => {
    log.warn("stale record cleanup failed", { error: error instanceof Error ? error.message : String(error) });
  });
  const result = { ...checks, telegram, durationMs: Date.now() - started };
  log.info("scheduled monitoring run", result);
  return c.json({ ok: true, ...result });
});

// Telegram's webhook. Answers 200 to anything Telegram sends, even when the
// message could not be handled, so Telegram does not keep re-sending it.
automation.post(
  "/api/telegram/webhook",
  bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.body(null, 413) }),
  async (c) => {
    const expected = telegramWebhookSecret();
    if (!expected || !safeEqual(c.req.header("x-telegram-bot-api-secret-token") ?? "", expected)) {
      return c.body(null, 401);
    }
    const update = (await c.req.json().catch(() => null)) as {
      message?: { chat?: { id?: unknown }; text?: unknown };
    } | null;
    const chatId = update?.message?.chat?.id;
    const text = update?.message?.text;
    if ((typeof chatId !== "number" && typeof chatId !== "string") || typeof text !== "string" || !text.trim()) {
      return c.json({ ok: true });
    }
    try {
      const reply = await handleTelegramText(String(chatId), text.slice(0, 200));
      await sendTelegramMessage(String(chatId), reply);
    } catch (error) {
      log.error("telegram update not handled", { error: error instanceof Error ? error.message : String(error) });
    }
    return c.json({ ok: true });
  },
);
