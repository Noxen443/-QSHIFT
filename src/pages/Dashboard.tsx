import { ArrowRight, Bell, ShieldCheck, Vault, Wallet } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { WalletButton } from "@/components/WalletButton";
import { shortAddress } from "@/lib/format";
import { useWallet } from "@/providers/wallet";
import { trpc } from "@/providers/trpc";

export default function Dashboard() {
  const wallet = useWallet();
  const enabled = Boolean(wallet.address && wallet.chain);
  const scan = trpc.qshift.scanWallet.useQuery(
    { chain: wallet.chain ?? "solana", address: wallet.address ?? "11111111111111111111111111111111" },
    { enabled, refetchOnWindowFocus: false },
  );
  const status = trpc.qshift.deploymentStatus.useQuery();

  if (!enabled) {
    return (
      <><PageHeader eyebrow="Overview" title="Your protection console" description="Connect a wallet to inspect your real mainnet setup and manage confirmed vaults." />
      <EmptyState icon={Wallet} title="Start with your wallet" description="Connection is handled by your browser wallet. QSHIFT never asks for a seed phrase." action={<WalletButton />} /></>
    );
  }

  return (
    <>
      <PageHeader eyebrow={`${wallet.chain} mainnet`} title={`Welcome, ${shortAddress(wallet.address!)}`} description="A live view of your QSHIFT readiness. Only confirmed on-chain activity changes these numbers." action={<Link to="/app/vaults?new=1" className="btn-primary">New vault <ArrowRight className="size-4" /></Link>} />
      <div className="grid border-y border-white/10 md:grid-cols-3">
        <div className="border-b border-white/10 p-6 md:border-b-0 md:border-r"><div className="data-label">Setup score</div><div className="mt-4 font-display text-5xl tracking-[-0.06em]">{scan.isLoading ? "—" : scan.data?.setupScore ?? 0}<span className="text-xl text-muted-foreground">/100</span></div><p className="mt-2 text-sm text-muted-foreground">Readiness, not a safety guarantee</p></div>
        <div className="border-b border-white/10 p-6 md:border-b-0 md:border-r"><div className="data-label">Confirmed vaults</div><div className="mt-4 font-display text-5xl tracking-[-0.06em]">{scan.isLoading ? "—" : scan.data?.confirmedVaults ?? 0}</div><p className="mt-2 text-sm text-muted-foreground">Registered after chain verification</p></div>
        <div className="p-6"><div className="data-label">Native balance</div><div className="mt-4 font-display text-3xl tracking-[-0.04em]">{scan.isLoading ? "—" : scan.data?.balance ?? "Unavailable"}</div><p className="mt-2 text-sm text-muted-foreground">Live public network data</p></div>
      </div>

      {scan.isError && <div role="alert" className="mt-6 border border-destructive/40 bg-destructive/5 p-4 text-sm leading-relaxed">The public network reader is temporarily unavailable. Your wallet has not been changed.<button onClick={() => void scan.refetch()} className="ml-2 min-h-11 cursor-pointer font-medium text-primary underline">Try again</button></div>}

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {[
          { to: "/app/vaults", icon: Vault, title: "Protection vaults", text: "Create a vault, inspect recovery settings and review confirmed status." },
          { to: "/app/security", icon: ShieldCheck, title: "Run Q-Score", text: "Scan this wallet or paste any public Solana or Ethereum address." },
          { to: "/app/monitoring", icon: Bell, title: "Monitoring", text: "Review active watchtowers and alerts attached to confirmed vaults." },
        ].map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to} className="group border border-white/10 bg-white/[0.015] p-6 transition-colors hover:border-primary/40 hover:bg-primary/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Icon className="size-5 text-primary" strokeWidth={1.5} /><h2 className="mt-6 font-display text-xl font-medium">{title}</h2><p className="mt-3 leading-relaxed text-muted-foreground">{text}</p><div className="mt-5 flex items-center gap-2 text-sm text-primary">Open <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" /></div>
          </Link>
        ))}
      </div>

      <div className="mt-10 border border-white/10 p-5 md:flex md:items-center md:justify-between">
        <div><div className="data-label">Deployment status</div><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Public readers are live. Vault creation activates only after the official program addresses are configured. The contracts are unaudited beta software: use only amounts you can afford to lose.</p></div>
        <div className="mt-4 flex gap-5 font-mono text-xs md:mt-0"><span className={status.data?.solanaVaults ? "text-primary" : "text-muted-foreground"}>SOL {status.data?.solanaVaults ? "READY" : "PENDING"}</span><span className={status.data?.ethereumVaults ? "text-primary" : "text-muted-foreground"}>ETH {status.data?.ethereumVaults ? "READY" : "PENDING"}</span></div>
      </div>
    </>
  );
}
