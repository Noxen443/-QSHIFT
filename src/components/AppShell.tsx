import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { Activity, Coins, LayoutDashboard, Menu, Radar, ShieldCheck, Vault } from "lucide-react";
import { LegalLinks } from "./LegalLinks";
import { Logo } from "./Logo";
import { WalletButton } from "./WalletButton";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { trpc } from "@/providers/trpc";

const navigation = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/app/vaults", label: "Vaults", icon: Vault },
  { to: "/app/security", label: "Q-Score", icon: ShieldCheck },
  { to: "/app/monitoring", label: "Monitoring", icon: Activity },
  { to: "/app/token", label: "Token utility", icon: Coins },
];

function BetaBadge() {
  return <span className="border border-primary/40 bg-primary/5 px-1.5 py-0.5 font-mono text-[9px] uppercase leading-none tracking-[0.16em] text-primary">Beta</span>;
}

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="grid gap-1" aria-label="Product navigation">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) => `flex min-h-12 items-center gap-3 border-l px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isActive ? "border-primary bg-primary/5 text-foreground" : "border-transparent text-muted-foreground hover:bg-white/[0.03] hover:text-foreground"}`}
        >
          <Icon className="size-4" strokeWidth={1.6} /> {label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const status = trpc.qshift.deploymentStatus.useQuery();
  const configured = Number(status.data?.ethereumVaults ?? false) + Number(status.data?.solanaVaults ?? false);

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-background/95 px-4 backdrop-blur md:px-6 lg:hidden">
        <Logo />
        <div className="flex items-center gap-2">
          <WalletButton />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild><Button size="icon" variant="ghost" className="size-11" aria-label="Open navigation"><Menu /></Button></SheetTrigger>
            <SheetContent side="right" className="border-white/10 bg-[#080c0f] p-0">
              <SheetHeader className="border-b border-white/10 p-5 text-left">
                <SheetTitle><Logo /></SheetTitle>
                <SheetDescription className="sr-only">Navigate between the QSHIFT protection console sections.</SheetDescription>
              </SheetHeader>
              <div className="py-4"><Navigation onNavigate={() => setOpen(false)} /></div>
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-white/10 bg-[#070a0d] lg:flex">
        <div className="flex h-20 items-center border-b border-white/10 px-6"><Logo /></div>
        <div className="flex items-center justify-between px-5 pb-5 pt-6 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Protection console <BetaBadge /></div>
        <Navigation />
        <div className="mt-auto border-t border-white/10 p-5">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Radar className="size-4 text-primary" /> Mainnet readers online</div>
          <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted-foreground">{configured}/2 vault deployments configured</p>
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col lg:pl-64">
        <div className="hidden h-20 items-center justify-end border-b border-white/10 px-8 lg:flex"><WalletButton /></div>
        <div className="mx-auto w-full max-w-[1440px] flex-1 p-4 pb-16 md:p-8 lg:p-10"><Outlet /></div>
        <footer className="border-t border-white/10">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between md:px-8 lg:px-10">
            <p className="flex min-h-11 items-center gap-2"><BetaBadge /> Contracts not audited · use small amounts</p>
            <LegalLinks linkClassName="min-h-11" />
          </div>
        </footer>
      </main>
    </div>
  );
}
