import { useState, type FormEvent } from "react";
import { Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/providers/trpc";
import { useWallet } from "@/providers/wallet";

// Lets the owner of a vault receive its alerts by e-mail. The wallet signs a
// message naming the address; the address then confirms with a link.
export function EmailAlerts() {
  const wallet = useWallet();
  const enabled = Boolean(wallet.chain && wallet.address);
  const input = { chain: wallet.chain ?? "solana", address: wallet.address ?? "11111111111111111111111111111111" };
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [working, setWorking] = useState(false);
  const status = trpc.emailAlerts.status.useQuery(input, { enabled });
  const requestSubscribe = trpc.emailAlerts.requestSubscribe.useMutation();
  const subscribe = trpc.emailAlerts.subscribe.useMutation();
  const requestUnsubscribe = trpc.emailAlerts.requestUnsubscribe.useMutation();
  const unsubscribeSigned = trpc.emailAlerts.unsubscribeSigned.useMutation();

  if (!enabled || !status.data?.available) return null;
  const { confirmedEmail, pendingEmail } = status.data;
  const showForm = editing || (!confirmedEmail && !pendingEmail);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!wallet.chain || !wallet.address || working) return;
    setWorking(true);
    try {
      const target = { chain: wallet.chain, address: wallet.address, email: email.trim() };
      const challenge = await requestSubscribe.mutateAsync(target);
      const signature = await wallet.signMessage(challenge.message);
      await subscribe.mutateAsync({ ...target, nonce: challenge.nonce, signature });
      setEditing(false);
      setEmail("");
      await status.refetch();
      toast.success("Confirmation e-mail sent. Open it and press Confirm.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not set up e-mail alerts");
    } finally {
      setWorking(false);
    }
  }

  async function turnOff() {
    if (!wallet.chain || !wallet.address || working) return;
    setWorking(true);
    try {
      const owner = { chain: wallet.chain, address: wallet.address };
      const challenge = await requestUnsubscribe.mutateAsync(owner);
      const signature = await wallet.signMessage(challenge.message);
      await unsubscribeSigned.mutateAsync({ ...owner, nonce: challenge.nonce, signature });
      await status.refetch();
      toast.success("E-mail alerts turned off");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not turn off e-mail alerts");
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="mt-10 border border-white/10 bg-white/[0.015] p-5 md:p-6" aria-labelledby="email-alerts">
      <div className="flex items-center gap-3"><Mail className="size-5 text-primary" /><h2 id="email-alerts" className="font-display text-xl">E-mail alerts</h2></div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Get an e-mail when a monitored vault of this wallet starts a recovery or is closed, even with this page closed. Your wallet signs once to prove it owns the vaults; nothing is moved.
      </p>
      {confirmedEmail && <p className="mt-3 text-sm">Alerts are sent to <span className="font-mono text-primary">{confirmedEmail}</span>.</p>}
      {pendingEmail && (
        <p className="mt-3 text-sm text-primary">
          Confirmation sent to <span className="font-mono">{pendingEmail}</span>. Open the e-mail and press Confirm within 24 hours; check the spam folder if it does not arrive.
        </p>
      )}
      {showForm ? (
        <form onSubmit={(event) => void submit(event)} className="mt-4 flex max-w-xl flex-col gap-2 sm:flex-row">
          <input
            type="email"
            required
            autoComplete="email"
            aria-label="E-mail address for alerts"
            className="field"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" className="min-h-11 shrink-0 bg-primary text-[#04110d]" disabled={working}>
            {working ? <RefreshCw className="size-4 animate-spin" /> : <Mail className="size-4" />} Send confirmation
          </Button>
          {(confirmedEmail || pendingEmail) && <Button type="button" variant="ghost" className="min-h-11" onClick={() => setEditing(false)}>Cancel</Button>}
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11 border-white/15" disabled={working} onClick={() => setEditing(true)}>{pendingEmail && !confirmedEmail ? "Use another address" : "Change e-mail"}</Button>
          {confirmedEmail && <Button variant="ghost" className="min-h-11" disabled={working} onClick={() => void turnOff()}>{working && <RefreshCw className="size-4 animate-spin" />} Turn off</Button>}
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">Alert e-mails come only from quantumshift.fast and never ask for your recovery secret or seed phrase. Each one has an unsubscribe link.</p>
    </section>
  );
}
