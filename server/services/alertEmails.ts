import { and, eq, isNotNull } from "drizzle-orm";
import { alertEmails } from "../../db/schema.js";
import { getDb } from "../queries/connection.js";
import { affectedRows } from "../queries/result.js";

export async function unsubscribeByToken(token: string) {
  const removed = await getDb().delete(alertEmails).where(eq(alertEmails.unsubscribeToken, token));
  return affectedRows(removed) > 0;
}

export async function confirmedAlertEmails(chain: "ethereum" | "solana", ownerAddress: string) {
  return getDb().select().from(alertEmails).where(and(
    eq(alertEmails.chain, chain),
    eq(alertEmails.ownerAddress, ownerAddress),
    isNotNull(alertEmails.confirmedAt),
  ));
}
