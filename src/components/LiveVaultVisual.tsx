import { ArrowUpRight, Check, LockKeyhole, Radar } from "lucide-react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";

export function LiveVaultVisual() {
  const stats = trpc.qshift.publicStats.useQuery();
  const data = stats.data;
  return (
    <div className="signal-frame relative overflow-hidden bg-[#090e11]/95">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><Radar className="size-3.5 text-primary" /> Live protection registry</div>
        <div className="flex items-center gap-2 font-mono text-[10px] text-primary"><span className="live-dot size-1.5 rounded-full bg-primary" /> MAINNET</div>
      </div>
      <div className="grid grid-cols-2 border-b border-white/10">
        <div className="border-r border-white/10 p-5 md:p-7">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Confirmed vaults</div>
          <div className="mt-3 font-display text-5xl font-medium tracking-[-0.06em]">{stats.isLoading ? "—" : data?.confirmedVaults ?? 0}</div>
          <div className="mt-2 text-xs text-muted-foreground">No simulated activity</div>
        </div>
        <div className="p-5 md:p-7">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">QSHIFT burned</div>
          <div className="mt-3 truncate font-display text-3xl font-medium tracking-[-0.05em] md:text-4xl">{stats.isLoading ? "—" : data?.burnedQshift ?? "0"}</div>
          <div className="mt-2 text-xs text-muted-foreground">Verified service events only</div>
        </div>
      </div>
      <div className="relative grid min-h-56 place-items-center overflow-hidden border-b border-white/10">
        <div className="radar-grid absolute inset-0 opacity-60" />
        <div className="radar-sweep absolute size-72 rounded-full" />
        <div className="relative z-10 grid size-28 place-items-center rounded-full border border-primary/30 bg-[#07120f]/90 shadow-[0_0_70px_rgba(0,217,163,0.12)]">
          <LockKeyhole className="size-7 text-primary" strokeWidth={1.2} />
        </div>
        <div className="absolute bottom-4 left-5 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">Extra factor · fixed destination · time delay</div>
      </div>
      <div className="grid gap-3 p-5 text-sm">
        <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Check className="size-4 text-primary" /> Solana</span><span className="font-mono text-xs">{data?.solanaVaults ?? 0} vaults</span></div>
        <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Check className="size-4 text-primary" /> Ethereum</span><span className="font-mono text-xs">{data?.ethereumVaults ?? 0} vaults</span></div>
        <Link to="/app" className="mt-2 flex min-h-11 items-center justify-between border-t border-white/10 pt-4 font-medium text-primary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Open protection console <ArrowUpRight className="size-4" /></Link>
      </div>
    </div>
  );
}
