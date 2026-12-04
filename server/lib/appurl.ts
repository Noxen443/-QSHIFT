// The public https origin this request reached, for links in Telegram messages
// and for the bot's webhook. PUBLIC_APP_URL overrides it. Vercel terminates TLS
// before the function, so the scheme is fixed to https rather than read from
// the (plain http) connection; local development has no use for these links.
export function publicAppUrl(headers: { get(name: string): string | null | undefined }): string | null {
  const configured = process.env.PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim();
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host) || /^(localhost|127\.|0\.0\.0\.0)/i.test(host)) return null;
  return `https://${host}`;
}
