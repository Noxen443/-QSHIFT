import { useEffect, useState } from "react";
import { ExternalLink, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/providers/trpc";
import { useWallet } from "@/providers/wallet";

// Lets the owner of a vault receive its alerts in Telegram. The wallet signs
// once; the server answers with a one-time t.me link that ties the chat that
// presses Start to this wallet.
export function TelegramAlerts() {
  const wallet = useWallet();
  const enabled = Boolean(wallet.chain && wallet.address);
  const input = { chain: wallet.chain ?? "solana", address: wallet.address ?? "11111111111111111111111111111111" };
  const [link, setLink] = useState<{ url: string; expiresAt: Date } | null>(null);
  const [working, setWorking] = useState(false);
  const status = trpc.telegram.status.useQuery(input, {
    enabled,
    // While a link is waiting for Start in Telegram, look for the result.
    refetchInterval: link ? 4_000 : false,
  });
  const requestLink = trpc.telegram.requestLink.useMutation();
  const createLink = trpc.telegram.createLink.useMutation();

  useEffect(() => {
    if (link && status.data?.linked) {
      setLink(null);
      toast.success("Telegram alerts connected");
    }
  }, [link, status.data?.linked]);

  useEffect(() => {
    if (!link) return;
    const timer = window.setTimeout(() => setLink(null), Math.max(0, new Date(link.expiresAt).getTime() - Date.now()));
    return () => window.clearTimeout(timer);
  }, [link]);

  if (!enabled || !status.data?.available) return null;

  async function connect() {
    if (!wallet.chain || !wallet.address || working) return;
    setWorking(true);
    try {
      const challenge = await requestLink.mutateAsync({ chain: wallet.chain, address: wallet.address });
      const signature = await wallet.signMessage(challenge.message);
      const created = await createLink.mutateAsync({ chain: wallet.chain, address: wallet.address, nonce: challenge.nonce, signature });
      setLink(created);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the Telegram link");
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="mt-10 border border-white/10 bg-white/[0.015] p-5 md:p-6" aria-labelledby="telegram-alerts">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-3"><Send className="size-5 text-primary" /><h2 id="telegram-alerts" className="font-display text-xl">Telegram alerts</h2></div>
          {status.data.linked ? (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Connected. A message is sent to your Telegram when a monitored vault of this wallet starts a recovery or is closed. To stop, send <span className="font-mono text-foreground">/stop</span> to the bot.
            </p>
          ) : (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Get a Telegram message when a monitored vault of this wallet starts a recovery or is closed, even with this page closed. Your wallet signs once to prove it owns the vaults; nothing is moved.
            </p>
          )}
          {link && (
            <p className="mt-3 text-sm text-primary">
              Open the link, press <strong>Start</strong> in Telegram, then come back here. The link works once and expires in 15 minutes.
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:flex-col">
          {link ? (
            <a href={link.url} target="_blank" rel="noreferrer" className="btn-primary min-h-11 justify-center"><ExternalLink className="size-4" /> Open Telegram</a>
          ) : (
            <Button variant={status.data.linked ? "outline" : "default"} className={status.data.linked ? "min-h-11 border-white/15" : "min-h-11 bg-primary text-[#04110d]"} disabled={working} onClick={() => void connect()}>
              {working ? <RefreshCw className="size-4 animate-spin" /> : <Send className="size-4" />}
              {status.data.linked ? "Link another chat" : "Connect Telegram"}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
