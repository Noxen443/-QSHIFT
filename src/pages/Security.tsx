import { useState } from "react";
import { Download, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { validChainAddress } from "@/lib/recovery";
import { useWallet } from "@/providers/wallet";
import { trpc } from "@/providers/trpc";
import type { SupportedChain } from "@contracts/qshift";

function SecurityContent({ initialChain, initialAddress }: { initialChain: SupportedChain; initialAddress: string }) {
  const [chain, setChain] = useState<SupportedChain>(initialChain);
  const [address, setAddress] = useState(initialAddress);
  const [submitted, setSubmitted] = useState<{ chain: SupportedChain; address: string } | null>(null);

  const scan = trpc.qshift.scanWallet.useQuery(submitted ?? { chain, address: "11111111111111111111111111111111" }, {
    enabled: Boolean(submitted),
    refetchOnWindowFocus: false,
    retry: false,
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const clean = address.trim();
    if (!validChainAddress(chain, clean)) {
      toast.error(`Enter a valid ${chain === "solana" ? "Solana" : "Ethereum"} address`);
      return;
    }
    setSubmitted({ chain, address: clean });
    if (submitted?.chain === chain && submitted.address === clean) void scan.refetch();
  }

  function downloadReport() {
    if (!scan.data) return;
    const blob = new Blob([JSON.stringify(scan.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qshift-qscore-${scan.data.chain}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader eyebrow="Q-Score" title="Inspect your protection setup" description="A live, read-only mainnet scan. The score measures QSHIFT readiness — it is not a prediction or a guarantee of wallet security." />
      <form onSubmit={submit} className="border-y border-white/10 py-6">
        <div className="mb-4 flex gap-2" role="group" aria-label="Network">
          {(["solana", "ethereum"] as const).map((item) => <button key={item} type="button" onClick={() => { setChain(item); setSubmitted(null); }} className={`min-h-11 cursor-pointer border px-4 font-mono text-xs uppercase tracking-[0.12em] transition-colors ${chain === item ? "border-primary bg-primary/10 text-primary" : "border-white/10 text-muted-foreground hover:border-white/25"}`}>{item}</button>)}
        </div>
        <label htmlFor="wallet-address" className="data-label">Public wallet address</label>
        <div className="mt-3 flex flex-col gap-3 md:flex-row">
          <input id="wallet-address" className="field font-mono text-sm" value={address} onChange={(event) => setAddress(event.target.value)} placeholder={chain === "solana" ? "Paste a Solana address" : "0x…"} autoComplete="off" spellCheck={false} />
          <Button type="submit" disabled={scan.isFetching} className="min-h-12 shrink-0 bg-primary text-[#04110d] hover:bg-primary/85 md:px-7"><Search className="size-4" />{scan.isFetching ? "Scanning…" : "Run scan"}</Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">No signature, approval or wallet connection is required to scan a public address.</p>
      </form>

      {!submitted && <div className="mt-8 flex min-h-64 flex-col items-start justify-center border border-dashed border-white/15 p-7"><ShieldCheck className="size-6 text-primary" /><h2 className="mt-5 font-display text-xl">Ready for a read-only check</h2><p className="mt-2 max-w-lg leading-relaxed text-muted-foreground">Choose a network, enter a public address and run the scan. QSHIFT will read public balances, activity and confirmed vault registrations.</p></div>}
      {scan.isError && <div role="alert" className="mt-8 border border-destructive/40 bg-destructive/5 p-5"><h2 className="font-display text-lg">Network scan unavailable</h2><p className="mt-2 text-muted-foreground">{scan.error.message}</p></div>}
      {scan.data && (
        <div className="mt-8">
          <div className="grid border-y border-white/10 md:grid-cols-[0.75fr_1.25fr]">
            <div className="border-b border-white/10 p-6 md:border-b-0 md:border-r"><div className="data-label">Setup score</div><div className="mt-4 font-display text-7xl tracking-[-0.08em] text-primary">{scan.data.setupScore}</div><div className="mt-1 text-muted-foreground">out of 100</div></div>
            <div className="grid grid-cols-2 gap-6 p-6"><div><div className="data-label">Balance</div><div className="mt-2 font-medium">{scan.data.balance}</div></div><div><div className="data-label">Account</div><div className="mt-2 font-medium capitalize">{scan.data.accountKind}</div></div><div><div className="data-label">Vaults</div><div className="mt-2 font-medium">{scan.data.confirmedVaults}</div></div><div><div className="data-label">Monitored</div><div className="mt-2 font-medium">{scan.data.monitoredVaults}</div></div></div>
          </div>
          <div className="mt-6 border-t border-white/10">{scan.data.findings.map((finding, index) => <div key={finding} className="flex gap-4 border-b border-white/10 py-5"><span className="font-mono text-xs text-primary">0{index + 1}</span><p className="leading-relaxed text-muted-foreground">{finding}</p></div>)}</div>
          <Button onClick={downloadReport} variant="outline" className="mt-6 min-h-11 border-white/15"><Download className="size-4" /> Download scan report</Button>
        </div>
      )}
    </>
  );
}

export default function Security() {
  const wallet = useWallet();
  const initialChain = wallet.chain ?? "solana";
  const initialAddress = wallet.address ?? "";

  return <SecurityContent key={`${initialChain}:${initialAddress}`} initialChain={initialChain} initialAddress={initialAddress} />;
}
