import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { log } from "./lib/logger.js";
import { publicAppUrl } from "./lib/appurl.js";
import { safeEqual } from "./lib/compare.js";
import { unsubscribeByToken } from "./services/alertEmails.js";
import { checkMonitoredVaults, deleteStaleRecords, deliverPendingAlerts } from "./services/monitoring.js";

// Routes called by machines, not by the site's pages: the scheduler that runs
// the monitoring checks, and mail apps unsubscribing with one click.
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
  const email = await deliverPendingAlerts(appUrl).catch((error: unknown) => {
    log.error("alert e-mail delivery failed", { error: error instanceof Error ? error.message : String(error) });
    return { sent: 0, failed: 0, configured: true, error: true };
  });
  await deleteStaleRecords().catch((error: unknown) => {
    log.warn("stale record cleanup failed", { error: error instanceof Error ? error.message : String(error) });
  });
  const result = { ...checks, email, durationMs: Date.now() - started };
  log.info("scheduled monitoring run", result);
  return c.json({ ok: true, ...result });
});

// One-click unsubscribe (RFC 8058): mail apps POST here from the
// List-Unsubscribe header of every alert e-mail. People clicking the link in
// the e-mail body land on the /alerts/unsubscribe page instead.
automation.post(
  "/api/alerts/email/unsubscribe",
  bodyLimit({ maxSize: 4 * 1024, onError: (c) => c.body(null, 413) }),
  async (c) => {
    const token = c.req.query("token") ?? "";
    if (!/^[a-f0-9]{64}$/.test(token)) return c.json({ error: "Invalid link" }, 400);
    await unsubscribeByToken(token);
    return c.json({ ok: true });
  },
);
