// E-mail delivery through Resend's HTTP API (https://resend.com). The only
// required setting is RESEND_API_KEY; the sending domain must be verified in
// Resend. The key is never logged.

const RESEND_API = "https://api.resend.com/emails";
const DEFAULT_FROM = "QSHIFT Alerts <alerts@quantumshift.fast>";
const DEFAULT_REPLY_TO = "support@quantumshift.fast";

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export class EmailApiError extends Error {
  override name = "EmailApiError";
  readonly status: number;
  constructor(status: number, detail: string | undefined) {
    super(`E-mail provider refused the message (${status}): ${detail ?? "no detail"}`);
    this.status = status;
  }

  // 422/400: this message or address will never be accepted; retrying is
  // pointless. 429 and 5xx are temporary.
  get permanent() {
    return this.status === 400 || this.status === 422;
  }
}

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  unsubscribeUrl?: string;
};

export async function sendEmail(message: OutgoingEmail) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) throw new Error("RESEND_API_KEY is not configured");
  const headers: Record<string, string> = {};
  if (message.unsubscribeUrl) {
    // One-click unsubscribe (RFC 8058): mail apps show their own button.
    headers["List-Unsubscribe"] = `<${message.unsubscribeUrl}>`;
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  let response: Response;
  try {
    response = await fetch(RESEND_API, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.ALERT_EMAIL_FROM?.trim() || DEFAULT_FROM,
        to: [message.to],
        reply_to: DEFAULT_REPLY_TO,
        subject: message.subject,
        text: message.text,
        html: message.html,
        headers,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new Error(`E-mail provider could not be reached: ${error instanceof Error ? error.name : "network error"}`);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new EmailApiError(response.status, data?.message);
  }
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

// Plain, readable layout that survives every mail client. Paragraphs are
// plain strings; links are given separately so they are escaped properly.
export function renderEmail(input: { paragraphs: string[]; button?: { label: string; url: string }; footer: string[] }) {
  const text = [
    ...input.paragraphs,
    ...(input.button ? [`${input.button.label}: ${input.button.url}`] : []),
    "—",
    ...input.footer,
  ].join("\n\n");
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:560px">',
    ...input.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`),
    input.button
      ? `<p><a href="${escapeHtml(input.button.url)}" style="display:inline-block;background:#18e0a8;color:#04110d;padding:10px 18px;text-decoration:none;font-weight:bold">${escapeHtml(input.button.label)}</a></p>`
      : "",
    '<hr style="border:none;border-top:1px solid #ddd;margin:24px 0">',
    ...input.footer.map((line) => `<p style="font-size:12px;color:#666">${escapeHtml(line)}</p>`),
    "</div>",
  ].join("");
  return { text, html };
}

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 2)}${"*".repeat(Math.max(1, Math.min(local.length - 2, 6)))}@${domain}`;
}
