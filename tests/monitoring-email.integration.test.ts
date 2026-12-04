// Integration test for scheduled monitoring and e-mail alerts against a real
// MySQL-compatible database. Skipped unless QSHIFT_TEST_DATABASE_URL points at
// an empty, migrated test database (npm run db:migrate with that URL), e.g.
//   QSHIFT_TEST_DATABASE_URL=mysql://user:pass@127.0.0.1:3306/qshift_test npx vitest run tests/monitoring-email.integration.test.ts
// The chain reads and the Resend API are replaced by fakes.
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

type SentEmail = {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
};
const resend = {
  sent: [] as SentEmail[],
  fail: null as null | { status: number; message: string },
};

const owner = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const otherOwner = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");
const VAULT = "0x1111111111111111111111111111111111111111";
const API_KEY = "re_test_key";
const CRON_SECRET = "cron-test-secret";
const SITE = "https://www.quantumshift.fast";
const wallet = { chain: "ethereum" as const, address: owner.address };

describe.skipIf(!databaseUrl)("scheduled monitoring with e-mail alerts", () => {
  let app: typeof import("../server/boot").default;
  let appRouter: typeof import("../server/router").appRouter;
  let caller: ReturnType<typeof import("../server/router").appRouter.createCaller>;
  let db: ReturnType<typeof import("../server/queries/connection").getDb>;
  let schema: typeof import("../db/schema");
  let monitoring: typeof import("../server/services/monitoring");

  const callerFor = (host: string) => appRouter.createCaller({
    req: new Request("http://internal/api/trpc", { headers: { host } }),
    resHeaders: new Headers(),
  });

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    process.env.RESEND_API_KEY = API_KEY;
    process.env.CRON_SECRET = CRON_SECRET;
    delete process.env.PUBLIC_APP_URL;
    delete process.env.ALERT_EMAIL_FROM;

    const realFetch = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      const href = String(url instanceof Request ? url.url : url);
      if (!href.startsWith("https://api.resend.com/")) return realFetch(url, init);
      expect(href).toBe("https://api.resend.com/emails");
      expect(new Headers(init?.headers).get("authorization")).toBe(`Bearer ${API_KEY}`);
      if (resend.fail) {
        return new Response(JSON.stringify({ statusCode: resend.fail.status, message: resend.fail.message }), { status: resend.fail.status });
      }
      resend.sent.push(JSON.parse(String(init?.body)) as SentEmail);
      return new Response(JSON.stringify({ id: `email-${resend.sent.length}` }), { status: 200 });
    });

    app = (await import("../server/boot")).default;
    appRouter = (await import("../server/router")).appRouter;
    db = (await import("../server/queries/connection")).getDb();
    schema = await import("../db/schema");
    monitoring = await import("../server/services/monitoring");
    caller = callerFor("www.quantumshift.fast");
  });

  beforeEach(async () => {
    for (const table of [schema.alerts, schema.alertEmails, schema.authChallenges, schema.vaults]) await db.delete(table);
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
    resend.sent = [];
    resend.fail = null;
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  const cron = async (authorization = `Bearer ${CRON_SECRET}`) => app.request("/api/cron/monitor", {
    headers: { host: "www.quantumshift.fast", authorization },
  });
  const runCron = async () => (await cron()).json();
  const tokenIn = (text: string, path: string) => new RegExp(`${path}\\?token=([a-f0-9]{64})`).exec(text)?.[1];

  async function subscribe(email: string, signer = owner) {
    const challenge = await caller.emailAlerts.requestSubscribe({ ...wallet, email });
    expect(challenge.message).toContain(`E-mail alerts to: ${email}`);
    const signature = await signer.signMessage({ message: challenge.message });
    return caller.emailAlerts.subscribe({ ...wallet, email, nonce: challenge.nonce, signature });
  }

  async function subscribeAndConfirm(email: string) {
    await subscribe(email);
    const confirmation = resend.sent.at(-1)!;
    const token = tokenIn(confirmation.text, `${SITE}/alerts/confirm`);
    expect(token).toBeDefined();
    await caller.emailAlerts.confirm({ token: token! });
    resend.sent = [];
  }

  it("refuses the scheduler without the right secret", async () => {
    expect((await cron("")).status).toBe(401);
    expect((await cron("Bearer wrong")).status).toBe(401);
    expect(chainState.reads).toBe(0);
  });

  it("turns alerts on only with a wallet signature and a confirmed address", async () => {
    expect(await caller.emailAlerts.status(wallet)).toEqual({ available: true, confirmedEmail: null, pendingEmail: null });
    // A wallet without vaults cannot subscribe.
    await expect(caller.emailAlerts.requestSubscribe({ chain: "ethereum", address: otherOwner.address, email: "x@example.com" }))
      .rejects.toThrow(/at least one confirmed vault/);
    // A signature from another wallet is refused.
    await expect(subscribe("alice@example.com", otherOwner)).rejects.toThrow(/invalid/);
    // A signature for one address cannot subscribe another.
    const challenge = await caller.emailAlerts.requestSubscribe({ ...wallet, email: "alice@example.com" });
    const signature = await owner.signMessage({ message: challenge.message });
    await expect(caller.emailAlerts.subscribe({ ...wallet, email: "mallory@example.com", nonce: challenge.nonce, signature }))
      .rejects.toThrow(/expired or was already used/);
    expect(resend.sent).toHaveLength(0);

    expect(await subscribe("alice@example.com")).toEqual({ pendingEmail: "al***@example.com" });
    expect(resend.sent).toHaveLength(1);
    const confirmation = resend.sent[0];
    expect(confirmation.to).toEqual(["alice@example.com"]);
    expect(confirmation.from).toBe("QSHIFT Alerts <alerts@quantumshift.fast>");
    expect(confirmation.reply_to).toBe("support@quantumshift.fast");
    expect(confirmation.subject).toBe("Confirm your QSHIFT alerts");
    const token = tokenIn(confirmation.text, `${SITE}/alerts/confirm`)!;
    expect(confirmation.html).toContain(`${SITE}/alerts/confirm?token=${token}`);
    expect(await caller.emailAlerts.status(wallet)).toMatchObject({ confirmedEmail: null, pendingEmail: "al***@example.com" });

    // Two minutes between confirmation e-mails, checked before asking to sign.
    await expect(caller.emailAlerts.requestSubscribe({ ...wallet, email: "bob@example.com" })).rejects.toThrow(/Wait two minutes/);

    // An unconfirmed address receives no alerts.
    chainState.value = { closed: false, recoveryRequestedAt: new Date() };
    expect(await runCron()).toMatchObject({ checked: 1, email: { sent: 0, failed: 0 } });
    expect(resend.sent).toHaveLength(1);

    const confirmed = await caller.emailAlerts.confirm({ token });
    expect(confirmed).toEqual({ chain: "ethereum", wallet: owner.address, email: "al***@example.com" });
    expect(await caller.emailAlerts.status(wallet)).toMatchObject({ confirmedEmail: "al***@example.com", pendingEmail: null });
    await expect(caller.emailAlerts.confirm({ token })).rejects.toThrow(/expired or was already used/);
  });

  it("keeps one address per wallet: a newly confirmed one replaces the old", async () => {
    await subscribeAndConfirm("alice@example.com");
    await subscribe("bob@example.com");
    // The old address keeps working until the new one is confirmed.
    expect(await caller.emailAlerts.status(wallet)).toMatchObject({ confirmedEmail: "al***@example.com", pendingEmail: "bo*@example.com" });
    const token = tokenIn(resend.sent.at(-1)!.text, `${SITE}/alerts/confirm`)!;
    await caller.emailAlerts.confirm({ token });
    const rows = await db.select().from(schema.alertEmails);
    expect(rows.map((row) => row.email)).toEqual(["bob@example.com"]);
  });

  it("raises one alert per state change and e-mails it once", async () => {
    await subscribeAndConfirm("alice@example.com");

    expect(await runCron()).toMatchObject({ ok: true, monitored: 1, checked: 1, failed: 0, email: { sent: 0 } });

    chainState.value = { closed: false, recoveryRequestedAt: new Date() };
    expect(await runCron()).toMatchObject({ checked: 1, email: { sent: 1, failed: 0 } });
    expect(resend.sent).toHaveLength(1);
    const alert = resend.sent[0];
    expect(alert.to).toEqual(["alice@example.com"]);
    expect(alert.subject).toBe("[QSHIFT Urgent] Recovery requested: Ethereum vault 0x1111…1111");
    expect(alert.text).toContain(VAULT);
    expect(alert.text).toContain(`${SITE}/app/monitoring`);
    expect(alert.text).toContain("fixed recovery destination");
    const [subscription] = await db.select().from(schema.alertEmails);
    expect(alert.headers["List-Unsubscribe"]).toBe(`<${SITE}/api/alerts/email/unsubscribe?token=${subscription.unsubscribeToken}>`);
    expect(alert.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(alert.text).toContain(`${SITE}/alerts/unsubscribe?token=${subscription.unsubscribeToken}`);

    await runCron();
    expect(resend.sent).toHaveLength(1);
    const stored = await db.select().from(schema.alerts);
    expect(stored).toHaveLength(1);
    expect(stored[0].notifiedAt).not.toBeNull();

    chainState.value = { closed: true, recoveryRequestedAt: null };
    await runCron();
    expect(resend.sent.map((email) => email.subject)).toEqual([
      "[QSHIFT Urgent] Recovery requested: Ethereum vault 0x1111…1111",
      "[QSHIFT Notice] Vault closed: Ethereum vault 0x1111…1111",
    ]);
    // Closed vaults leave the schedule.
    expect(await runCron()).toMatchObject({ monitored: 0 });
  });

  it("records a change once when two checks race", async () => {
    const [vault] = await db.select().from(schema.vaults);
    chainState.value = { closed: false, recoveryRequestedAt: new Date() };
    await Promise.all([monitoring.synchronizeVault(vault), monitoring.synchronizeVault(vault), monitoring.synchronizeVault(vault)]);
    expect(await db.select().from(schema.alerts)).toHaveLength(1);
  });

  it("retries after a temporary failure and drops an address the provider refuses", async () => {
    await subscribeAndConfirm("alice@example.com");
    chainState.value = { closed: false, recoveryRequestedAt: new Date() };

    resend.fail = { status: 503, message: "Service unavailable" };
    expect(await runCron()).toMatchObject({ email: { sent: 0, failed: 1 } });
    expect((await db.select().from(schema.alerts))[0].notifiedAt).toBeNull();

    resend.fail = null;
    expect(await runCron()).toMatchObject({ email: { sent: 1, failed: 0 } });
    expect((await db.select().from(schema.alerts))[0].notifiedAt).not.toBeNull();

    chainState.value = { closed: true, recoveryRequestedAt: null };
    resend.fail = { status: 422, message: "Invalid `to` field" };
    expect(await runCron()).toMatchObject({ email: { sent: 0, failed: 0 } });
    const alerts = await db.select().from(schema.alerts);
    expect(alerts.every((alert) => alert.notifiedAt)).toBe(true);
    expect(await caller.emailAlerts.status(wallet)).toMatchObject({ confirmedEmail: null });
  });

  it("does not keep an address whose confirmation e-mail fails", async () => {
    resend.fail = { status: 422, message: "Invalid `to` field" };
    await expect(subscribe("alice@example.com")).rejects.toThrow(/was refused/);
    resend.fail = { status: 500, message: "Internal error" };
    await expect(subscribe("alice@example.com")).rejects.toThrow(/could not be sent/);
    expect(await db.select().from(schema.alertEmails)).toHaveLength(0);
  });

  it("never puts links to another host in an e-mail", async () => {
    const forged = callerFor("evil.example");
    const challenge = await forged.emailAlerts.requestSubscribe({ ...wallet, email: "alice@example.com" });
    const signature = await owner.signMessage({ message: challenge.message });
    await expect(forged.emailAlerts.subscribe({ ...wallet, email: "alice@example.com", nonce: challenge.nonce, signature }))
      .rejects.toThrow(/PUBLIC_APP_URL/);
    expect(resend.sent).toHaveLength(0);
  });

  it("does not replay alerts older than a day", async () => {
    await db.insert(schema.alerts).values({
      chain: "ethereum",
      ownerAddress: owner.address,
      vaultAddress: VAULT,
      severity: "critical",
      title: "Recovery requested",
      message: "old",
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60_000),
    });
    await subscribeAndConfirm("alice@example.com");
    await runCron();
    expect(resend.sent).toHaveLength(0);
  });

  it("unsubscribes with one click, from the page, or with a signature", async () => {
    await subscribeAndConfirm("alice@example.com");
    let [row] = await db.select().from(schema.alertEmails);
    const oneClick = (token: string) => app.request(`/api/alerts/email/unsubscribe?token=${token}`, {
      method: "POST",
      headers: { host: "www.quantumshift.fast", "content-type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    });
    expect((await oneClick("not-a-token")).status).toBe(400);
    expect((await oneClick(row.unsubscribeToken)).status).toBe(200);
    expect(await caller.emailAlerts.status(wallet)).toMatchObject({ confirmedEmail: null });

    await subscribeAndConfirm("alice@example.com");
    [row] = await db.select().from(schema.alertEmails);
    expect(await caller.emailAlerts.unsubscribe({ token: row.unsubscribeToken })).toEqual({ removed: true });
    expect(await caller.emailAlerts.unsubscribe({ token: row.unsubscribeToken })).toEqual({ removed: false });

    await subscribeAndConfirm("alice@example.com");
    const challenge = await caller.emailAlerts.requestUnsubscribe(wallet);
    await expect(caller.emailAlerts.unsubscribeSigned({ ...wallet, nonce: challenge.nonce, signature: await otherOwner.signMessage({ message: challenge.message }) }))
      .rejects.toThrow(/invalid/);
    const fresh = await caller.emailAlerts.requestUnsubscribe(wallet);
    await caller.emailAlerts.unsubscribeSigned({ ...wallet, nonce: fresh.nonce, signature: await owner.signMessage({ message: fresh.message }) });
    expect(await db.select().from(schema.alertEmails)).toHaveLength(0);
  });
});
