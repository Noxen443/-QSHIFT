import { ArrowRight, CheckCircle2, Coins, Flame, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link } from "react-router";
import { PageHeader } from "@/components/PageHeader";
import { QSHIFT_TOTAL_SUPPLY } from "@contracts/qshift";
import { trpc } from "@/providers/trpc";

export default function TokenPage() {
  const status = trpc.qshift.deploymentStatus.useQuery();
  const stats = trpc.qshift.publicStats.useQuery();
  const tokenInfo = trpc.qshift.tokenInfo.useQuery(undefined, { enabled: Boolean(status.data?.qshiftToken), retry: false });

  return (
    <>
      <PageHeader eyebrow="QSHIFT utility" title="One token. Real protection work." description="QSHIFT is a Solana SPL token with a planned supply of one billion. Vault access and emergency recovery never require it." />

      <div className="grid border-y border-white/10 md:grid-cols-3">
        <div className="border-b border-white/10 p-6 md:border-b-0 md:border-r"><div className="data-label">Planned total supply</div><div className="mt-4 font-display text-3xl tracking-[-0.04em]">{Number(QSHIFT_TOTAL_SUPPLY).toLocaleString("en-US")} <span className="text-lg text-muted-foreground">QSHIFT</span></div><p className="mt-2 text-sm text-muted-foreground">Launch configuration, not a claim of circulating supply</p></div>
        <div className="border-b border-white/10 p-6 md:border-b-0 md:border-r"><div className="data-label">Verified burned</div><div className="mt-4 font-display text-3xl tracking-[-0.04em] text-primary">{stats.data?.burnedQshift ?? "0"} <span className="text-lg text-muted-foreground">QSHIFT</span></div><p className="mt-2 text-sm text-muted-foreground">Only confirmed burn transactions are counted</p></div>
        <div className="p-6"><div className="data-label">Token configuration</div><div className={`mt-4 font-mono text-sm ${status.data?.qshiftToken ? "text-primary" : "text-muted-foreground"}`}>{status.data?.qshiftToken ? "MINT CONFIGURED" : "AWAITING MAINNET MINT"}</div><p className="mt-2 break-all font-mono text-xs text-muted-foreground">{status.data?.qshiftMint ?? "The launchpad mint address has not been configured."}</p>{tokenInfo.data && <p className="mt-3 text-xs text-muted-foreground">On-chain supply: {Number(tokenInfo.data.currentSupply).toLocaleString("en-US", { maximumFractionDigits: tokenInfo.data.decimals })} · {tokenInfo.data.decimals} decimals</p>}{tokenInfo.isError && <p className="mt-3 text-xs text-destructive">The configured mint could not be read.</p>}</div>
      </div>

      <section className="mt-12 grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="flex items-center gap-3"><Flame className="size-5 text-primary" /><h2 className="font-display text-2xl">Burn to activate monitoring</h2></div>
          <p className="mt-5 max-w-2xl leading-relaxed text-muted-foreground">For a Solana vault, enabling monitoring combines two independent proofs: a message signed by the vault owner and a confirmed burn of 1 QSHIFT from that same wallet. The token is consumed by the SPL Token program, not sent to QSHIFT.</p>
          <div className="mt-7 border-t border-white/10">
            {[
              "The owner authorizes one specific vault and one specific activation.",
              "The wallet signs a real burn transaction on Solana mainnet.",
              "QSHIFT verifies the mint, signer, amount and confirmed transaction before enabling monitoring.",
              "Disabling monitoring is free. A later reactivation requires a new burn.",
            ].map((item) => <div key={item} className="flex gap-3 border-b border-white/10 py-4 text-sm leading-relaxed"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{item}</div>)}
          </div>
          <Link to="/app/monitoring" className="btn-primary mt-7">Open monitoring <ArrowRight className="size-4" /></Link>
          {!status.data?.qshiftToken && <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">Burn activation remains unavailable until the official mint is configured. No substitute token or simulated burn is accepted.</p>}
        </div>

        <aside className="border border-white/10 bg-white/[0.015] p-6 md:p-8">
          <LockKeyhole className="size-6 text-primary" strokeWidth={1.5} />
          <h2 className="mt-6 font-display text-xl">Emergency access stays unconditional</h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">A user can always withdraw with the owner wallet and recovery secret, or use timed recovery to the fixed destination. QSHIFT never gates either path behind a payment, subscription or token balance.</p>
          <div className="mt-6 flex items-start gap-3 border-t border-white/10 pt-5"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" /><p className="text-xs leading-relaxed text-muted-foreground">Ethereum vaults use the same non-custodial recovery model. Automatic conversion of Ethereum payments into QSHIFT is not part of this build.</p></div>
        </aside>
      </section>

      <section className="mt-12 border-t border-white/10 pt-8">
        <div className="flex items-center gap-3"><Coins className="size-5 text-primary" /><h2 className="font-display text-xl">Single-supply design</h2></div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">The canonical token exists once on Solana. The platform reads both Solana and Ethereum without issuing a second QSHIFT supply or operating a proprietary asset bridge.</p>
      </section>
    </>
  );
}
