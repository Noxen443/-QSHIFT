import { and, asc, eq, gt, isNull, lte, ne } from "drizzle-orm";
import { alertEmails, alerts, authChallenges, vaults } from "../../db/schema.js";
import { getDb } from "../queries/connection.js";
import { affectedRows } from "../queries/result.js";
import { log } from "../lib/logger.js";
import { readVaultStatus } from "./sync.js";
import { confirmedAlertEmails } from "./alertEmails.js";
import { emailConfigured, EmailApiError, renderEmail, sendEmail } from "./email.js";

type Vault = typeof vaults.$inferSelect;

const ALERTS = {
  recovery: {
    severity: "critical" as const,
    title: "Recovery requested",
    message: "A timed recovery was confirmed on-chain. Verify the fixed destination and review the transaction before the delay elapses.",
  },
  closed: {
    severity: "warning" as const,
    title: "Vault closed",
    message: "The vault was closed on-chain: its balance was withdrawn by the owner or paid out by a completed recovery. If you did not do this, review the transaction now.",
  },
};

// Reads one vault on-chain and stores its status. The UPDATE only applies if
// the stored status is still the one read before, so when two checks run at
// once (the scheduled one and an open page) exactly one of them records the
// change and raises the alert.
export async function synchronizeVault(vault: Vault) {
  const state = await readVaultStatus(vault.chain, vault.vaultAddress);
  const status = state.closed ? ("closed" as const) : state.recoveryRequestedAt ? ("recovery" as const) : ("active" as const);
  if (status !== vault.status) {
    const changed = await getDb().update(vaults).set({ status }).where(and(eq(vaults.id, vault.id), eq(vaults.status, vault.status)));
    const alert = status === "recovery" ? ALERTS.recovery : status === "closed" ? ALERTS.closed : null;
    if (affectedRows(changed) === 1 && alert) {
      await getDb().insert(alerts).values({
        chain: vault.chain,
        ownerAddress: vault.ownerAddress,
        vaultAddress: vault.vaultAddress,
        ...alert,
      });
    }
  }
  return { vaultAddress: vault.vaultAddress, status, recoveryRequestedAt: state.recoveryRequestedAt };
}

// Checks every monitored vault, a few at a time, until the time budget runs
// out. Vaults not reached are reported so the log shows when the schedule can
// no longer keep up.
export async function checkMonitoredVaults(input: { deadline: number; concurrency?: number }) {
  const monitored = await getDb().select().from(vaults)
    .where(and(eq(vaults.monitoringEnabled, true), ne(vaults.status, "closed")))
    .orderBy(asc(vaults.id))
    .limit(1000);
  // Random order: if a run cannot reach every vault in time, the next runs
  // reach the others instead of always stopping at the same place.
  const queue = [...monitored];
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  let checked = 0;
  let failed = 0;
  const worker = async () => {
    while (queue.length > 0 && Date.now() < input.deadline) {
      const vault = queue.shift()!;
      try {
        await synchronizeVault(vault);
        checked += 1;
      } catch (error) {
        failed += 1;
        log.warn("scheduled vault check failed", {
          chain: vault.chain,
          vault: vault.vaultAddress,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  };
  await Promise.all(Array.from({ length: input.concurrency ?? 4 }, worker));
  return { monitored: monitored.length, checked, failed, notReached: queue.length };
}

const CHAIN_LABEL = { ethereum: "Ethereum", solana: "Solana" } as const;
const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

function alertEmail(alert: typeof alerts.$inferSelect, appUrl: string, unsubscribeToken: string) {
  const unsubscribeUrl = `${appUrl}/api/alerts/email/unsubscribe?token=${unsubscribeToken}`;
  const { text, html } = renderEmail({
    paragraphs: [
      `${alert.title} on your ${CHAIN_LABEL[alert.chain]} vault ${alert.vaultAddress}.`,
      alert.message,
      ...(alert.title === ALERTS.recovery.title
        ? ["The funds can only be paid to the fixed recovery destination chosen at creation. If you did not request this, your recovery secret may be exposed: make sure you still control that destination."]
        : []),
    ],
    button: { label: "Open QSHIFT monitoring", url: `${appUrl}/app/monitoring` },
    footer: [
      "QSHIFT will never ask for your recovery secret or seed phrase. Alert e-mails only come from quantumshift.fast.",
      `Stop these e-mails: ${appUrl}/alerts/unsubscribe?token=${unsubscribeToken}`,
    ],
  });
  const icon = alert.severity === "critical" ? "Urgent" : "Notice";
  return {
    subject: `[QSHIFT ${icon}] ${alert.title}: ${CHAIN_LABEL[alert.chain]} vault ${shortAddress(alert.vaultAddress)}`,
    text,
    html,
    unsubscribeUrl,
  };
}

// E-mails alerts that no scheduled run has handled yet to the owner's
// confirmed address. Only alerts from the last 24 hours are sent, so
// subscribing later, or configuring e-mail later, does not replay old
// history. A temporary failure leaves the alert for the next run.
export async function deliverPendingAlerts(appUrl: string | null) {
  if (!emailConfigured() || !appUrl) return { sent: 0, failed: 0, configured: emailConfigured() };
  const since = new Date(Date.now() - 24 * 60 * 60_000);
  const pending = await getDb().select().from(alerts)
    .where(and(isNull(alerts.notifiedAt), gt(alerts.createdAt, since)))
    .orderBy(asc(alerts.id))
    .limit(100);
  let sent = 0;
  let failed = 0;
  for (const alert of pending) {
    let retry = false;
    for (const subscription of await confirmedAlertEmails(alert.chain, alert.ownerAddress)) {
      try {
        await sendEmail({ to: subscription.email, ...alertEmail(alert, appUrl, subscription.unsubscribeToken) });
        sent += 1;
      } catch (error) {
        if (error instanceof EmailApiError && error.permanent) {
          // The provider will never accept this address: stop using it.
          await getDb().delete(alertEmails).where(eq(alertEmails.id, subscription.id));
          log.warn("alert e-mail address dropped", { alert: alert.id, error: error.message });
        } else {
          retry = true;
          failed += 1;
          log.warn("alert e-mail not delivered", { alert: alert.id, error: error instanceof Error ? error.message : String(error) });
        }
      }
    }
    if (!retry) await getDb().update(alerts).set({ notifiedAt: new Date() }).where(eq(alerts.id, alert.id));
  }
  return { sent, failed, configured: true };
}

// Housekeeping: signature challenges that expired over a day ago, and
// e-mail addresses whose confirmation link expired unused.
export async function deleteStaleRecords() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60_000);
  await getDb().delete(authChallenges).where(lte(authChallenges.expiresAt, dayAgo));
  await getDb().delete(alertEmails).where(and(isNull(alertEmails.confirmedAt), lte(alertEmails.confirmExpiresAt, new Date())));
}
