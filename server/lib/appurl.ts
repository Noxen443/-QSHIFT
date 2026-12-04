// The public https origin this request reached, for links in alert e-mails.
// PUBLIC_APP_URL overrides it. Without it, only the official domain and Vercel
// deployment hosts are accepted, so a forged Host header can never put
// another site's links into an e-mail sent from quantumshift.fast. Vercel
// terminates TLS before the function, so the scheme is fixed to https.
export function publicAppUrl(headers: { get(name: string): string | null | undefined }): string | null {
  const configured = process.env.PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim();
  if (!/^([a-z0-9-]+\.)*(quantumshift\.fast|vercel\.app)$/i.test(host)) return null;
  return `https://${host.toLowerCase()}`;
}
