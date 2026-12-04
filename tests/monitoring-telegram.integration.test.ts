// Integration test for scheduled monitoring and Telegram alerts against a real
// MySQL-compatible database. Skipped unless QSHIFT_TEST_DATABASE_URL points at
// an empty, migrated test database (npm run db:migrate with that URL), e.g.
//   QSHIFT_TEST_DATABASE_URL=mysql://user:pass@127.0.0.1:3306/qshift_test npx vitest run tests/monitoring-telegram.integration.test.ts
// The chain reads and the Telegram Bot API are replaced by fakes.
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const databaseUrl = process.env.QSHIFT_TEST_DATABASE_URL;

const chainState = vi.hoisted(() => ({
  value: { closed: false, recoveryRequestedAt: null as Date | null },
  reads: 0,
}));
vi.mock("../server/services/sync.js", () => ({
  readVaultStatus: async () => {
    chainState.reads += 1;
    return chainState.value;
  },
}));

type TelegramCall = { method: string; body: Record<string, unknown> };
const telegram = {
  calls: [] as TelegramCall[],
  webhookUrl: "",
  failSend: null as null | { status: number; description: string },
};

const owner = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const otherOwner = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");
const VAULT = "0x1111111111111111111111111111111111111111";
const TOKEN = "123456:TEST-token";
const CRON_SECRET = "cron-test-secret";

describe.skipIf(!databaseUrl)("scheduled monitoring with Telegram alerts", () => {
  let app: typeof import("../server/boot").default;
  let caller: ReturnType<typeof import("../server/router").appRouter.createCaller>;
  let db: ReturnType<typeof import("../server/queries/connection").getDb>;
  let schema: typeof import("../db/schema");
  let monitoring: typeof import("../server/services/monitoring");
  let webhookSecret: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    process.env.TELEGRAM_BOT_TOKEN = TOKEN;
    process.env.CRON_SECRET = CRON_SECRET;
    delete process.env.PUBLIC_APP_URL;

    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      const href = String(url instanceof Request ? url.url : url);
      if (!href.startsWith("https://api.telegram.org/")) return realFetch(url, init);
      expect(href.startsWith(`https://api.telegram.org/bot${TOKEN}/`)).toBe(true);
      const method = href.split("/").pop()!;
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      telegram.calls.push({ method, body });
      const ok = (result: unknown) => new Response(JSON.stringify({ ok: true, result }), { status: 200 });
      if (method === "getMe") return ok({ username: "qshift_test_bot" });
      if (method === "getWebhookInfo") return ok({ url: telegram.webhookUrl });
      if (method === "setWebhook") {
        telegram.webhookUrl = String(body.url);
        return ok(true);
      }
      if (method === "sendMessage") {
        if (telegram.failSend) {
          return new Response(JSON.stringify({ ok: false, description: telegram.failSend.description }), { status: telegram.failSend.status });
        }
        return ok({ message_id: telegram.calls.length });
      }
      return new Response(JSON.stringify({ ok: false, description: "unknown method" }), { status: 404 });
    });

    app = (await import("../server/boot")).default;
    const { appRouter } = await import("../server/router");
    db = (await import("../server/queries/connection")).getDb();
    schema = await import("../db/schema");
    monitoring = await import("../server/services/monitoring");
    webhookSecret = (await import("../server/services/telegram")).telegramWebhookSecret()!;
    caller = appRouter.createCaller({
      req: new Request("http://internal/api/trpc", { headers: { host: "www.quantumshift.fast" } }),
      resHeaders: new Headers(),
    });
  });

  beforeEach(async () => {
    for (const table of [schema.alerts, schema.telegramLinks, schema.authChallenges, schema.vaults]) await db.delete(table);
    await db.insert(schema.vaults).values({
      chain: "ethereum",
      ownerAddress: owner.address,
      recoveryAddress: "0x2222222222222222222222222222222222222222",
      vaultAddress: VAULT,
      commitmentHash: `0x${"ab".repeat(32)}`,
      recoveryDelaySeconds: 3600,
      activationTxHash: `0x${"cd".repeat(32)}`,
      monitoringEnabled: true,
    });
    chainState.value = { closed: false, recoveryRequestedAt: null };
    chainState.reads = 0;
    telegram.calls = [];
    telegram.failSend = null;
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  const cron = (authorization?: string) => app.request("/api/cron/monitor", {
    headers: { host: "www.quantumshift.fast", ...(authorization ? { authorization } : {}) },
  });
  const webhook = (text: string, chatId = 777, secret = webhookSecret) => app.request("/api/telegram/webhook", {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": secret },
    body: JSON.stringify({ update_id: 1, message: { message_id: 1, chat: { id: chatId, type: "private" }, text } }),
  });
  const sent = () => telegram.calls.filter((call) => call.method === "sendMessage");

  async function linkTelegram(chatId = 777) {
    const challenge = await caller.telegram.requestLink({ chain: "ethereum", address: owner.address });
    const signature = await owner.signMessage({ message: challenge.message });
    const link = await caller.telegram.createLink({ chain: "ethereum", address: owner.address, nonce: challenge.nonce, signature });
    const code = new URL(link.url).searchParams.get("start")!;
    const response = await webhook(`/start ${code}`, chatId);
    expect(response.status).toBe(200);
    return { link, code };
  }

  it("refuses the scheduler without the right secret", async () => {
    expect((await cron()).status).toBe(401);
    expect((await cron("Bearer wrong")).status).toBe(401);
    expect(chainState.reads).toBe(0);
  });

  it("links a chat only through a wallet signature and a one-time code", async () => {
    expect(await caller.telegram.status({ chain: "ethereum", address: owner.address })).toEqual({ available: true, linked: false });
    // A wallet without vaults cannot start a link.
    await expect(caller.telegram.requestLink({ chain: "ethereum", address: otherOwner.address })).rejects.toThrow(/at least one confirmed vault/);
    // A signature from another wallet is refused.
    const challenge = await caller.telegram.requestLink({ chain: "ethereum", address: owner.address });
    const forged = await otherOwner.signMessage({ message: challenge.message });
    await expect(caller.telegram.createLink({ chain: "ethereum", address: owner.address, nonce: challenge.nonce, signature: forged })).rejects.toThrow(/invalid/);

    const { link, code } = await linkTelegram();
    expect(link.url).toBe(`https://t.me/qshift_test_bot?start=${code}`);
    expect(telegram.webhookUrl).toBe("https://www.quantumshift.fast/api/telegram/webhook");
    expect(telegram.calls.find((call) => call.method === "setWebhook")?.body.secret_token).toBe(webhookSecret);
    expect(String(sent().at(-1)?.body.text)).toMatch(/Alerts are on for the Ethereum wallet/);
    expect(await caller.telegram.status({ chain: "ethereum", address: owner.address })).toEqual({ available: true, linked: true });

    // The same code cannot be used again, from another chat.
    await webhook(`/start ${code}`, 999);
    expect(String(sent().at(-1)?.body.text)).toMatch(/expired or was already used/);
    // Wrong webhook secret: rejected before anything is read.
    expect((await webhook("/status", 777, "wrong")).status).toBe(401);
  });

  it("raises one alert per state change and delivers it once", async () => {
    await linkTelegram();
    telegram.calls = [];

    const quiet = await (await cron(`Bearer ${CRON_SECRET}`)).json();
    expect(quiet).toMatchObject({ ok: true, monitored: 1, checked: 1, failed: 0, telegram: { sent: 0 } });

    chainState.value = { closed: false, recoveryRequestedAt: new Date() };
    const first = await (await cron(`Bearer ${CRON_SECRET}`)).json();
    expect(first).toMatchObject({ checked: 1, telegram: { sent: 1, failed: 0 } });
    expect(sent()).toHaveLength(1);
    expect(sent()[0].body.chat_id).toBe("777");
    expect(String(sent()[0].body.text)).toContain("Recovery requested");
    expect(String(sent()[0].body.text)).toContain(VAULT);
    expect(String(sent()[0].body.text)).toContain("https://www.quantumshift.fast/app/monitoring");

    await cron(`Bearer ${CRON_SECRET}`);
    expect(sent()).toHaveLength(1);
    const stored = await db.select().from(schema.alerts);
    expect(stored).toHaveLength(1);
    expect(stored[0].notifiedAt).not.toBeNull();

    chainState.value = { closed: true, recoveryRequestedAt: null };
    await cron(`Bearer ${CRON_SECRET}`);
    expect(sent().map((call) => String(call.body.text).split("\n")[0])).toEqual(["🚨 QSHIFT: Recovery requested", "⚠️ QSHIFT: Vault closed"]);
    // Closed vaults leave the schedule.
    expect(await (await cron(`Bearer ${CRON_SECRET}`)).json()).toMatchObject({ monitored: 0 });
  });

  it("records a change once when two checks race", async () => {
    const [vault] = await db.select().from(schema.vaults);
    chainState.value = { closed: false, recoveryRequestedAt: new Date() };
    await Promise.all([monitoring.synchronizeVault(vault), monitoring.synchronizeVault(vault), monitoring.synchronizeVault(vault)]);
    expect(await db.select().from(schema.alerts)).toHaveLength(1);
  });

  it("keeps an alert for the next run when Telegram fails, and drops a blocked chat", async () => {
    await linkTelegram();
    chainState.value = { closed: false, recoveryRequestedAt: new Date() };

    telegram.failSend = { status: 502, description: "Bad Gateway" };
    expect(await (await cron(`Bearer ${CRON_SECRET}`)).json()).toMatchObject({ telegram: { sent: 0, failed: 1 } });
    expect((await db.select().from(schema.alerts))[0].notifiedAt).toBeNull();

    telegram.failSend = { status: 403, description: "Forbidden: bot was blocked by the user" };
    await cron(`Bearer ${CRON_SECRET}`);
    expect((await db.select().from(schema.alerts))[0].notifiedAt).not.toBeNull();
    expect(await caller.telegram.status({ chain: "ethereum", address: owner.address })).toMatchObject({ linked: false });
  });

  it("does not replay alerts older than a day, and /stop unlinks", async () => {
    await db.insert(schema.alerts).values({
      chain: "ethereum",
      ownerAddress: owner.address,
      vaultAddress: VAULT,
      severity: "critical",
      title: "Recovery requested",
      message: "old",
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60_000),
    });
    await linkTelegram();
    telegram.calls = [];
    await cron(`Bearer ${CRON_SECRET}`);
    expect(sent()).toHaveLength(0);

    await webhook("/stop");
    expect(String(sent().at(-1)?.body.text)).toMatch(/Alerts turned off for 1 wallet/);
    expect(await caller.telegram.status({ chain: "ethereum", address: owner.address })).toMatchObject({ linked: false });
  });
});
