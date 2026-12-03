import { ArrowRight, Bell, Check, KeyRound, LockKeyhole, ShieldCheck, X } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import { LiveVaultVisual } from "@/components/LiveVaultVisual";

const features = [
  { icon: ShieldCheck, title: "Know your setup", text: "Scan a public wallet, inspect confirmed QSHIFT protection and understand what is still missing. The score measures readiness, not absolute safety." },
  { icon: KeyRound, title: "Add an independent factor", text: "Create a vault with a recovery secret stored offline. A compromised wallet alone is not enough to meet the vault's withdrawal rules." },
  { icon: Bell, title: "Keep watch", text: "Monitor confirmed vaults, review alerts and keep your recovery path visible without surrendering custody to the platform." },
];

export default function Home() {
  return (
    <div className="min-h-dvh overflow-hidden bg-background">
      <header className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-5 md:px-10">
        <Logo />
        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          <a href="#product" className="nav-link">Product</a>
          <a href="#security" className="nav-link">Security</a>
          <a href="#token" className="nav-link">Token utility</a>
        </nav>
        <WalletButton />
      </header>
      <main>
        <section className="framed-hero mx-auto max-w-[1440px] px-5 py-12 md:px-10 md:py-20 lg:py-24">
          <div className="grid items-center gap-14 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16">
            <div className="relative z-10">
              <div className="mb-7 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                <span className="border border-primary/30 bg-primary/5 px-3 py-2 text-primary">Solana + Ethereum</span>
                <span>Non-custodial protection</span>
              </div>
              <h1 className="max-w-3xl font-display text-[clamp(3.2rem,7vw,6.8rem)] font-medium leading-[0.9] tracking-[-0.07em]">Your exit plan shouldn't depend on <span className="text-primary">one key.</span></h1>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">QSHIFT adds an independent protection layer and a pre-set recovery path to your crypto. Useful for wallet loss today. Prepared for quantum risk tomorrow.</p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link to="/app/vaults?new=1" className="btn-primary">Create your vault <ArrowRight className="size-4" /></Link>
                <Link to="/app/security" className="btn-secondary">Check my wallet</Link>
              </div>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground">Mainnet-native. No seed phrase requests. No emergency withdrawal fees.</p>
            </div>
            <LiveVaultVisual />
          </div>
        </section>
        <section id="product" className="border-t border-white/10">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-20 md:px-10 lg:grid-cols-[0.8fr_1.2fr] lg:py-28">
            <div>
              <div className="section-label">[ THE PRODUCT ]</div>
              <h2 className="mt-5 font-display text-4xl font-medium leading-tight tracking-[-0.05em] md:text-5xl">One control center for the day something goes wrong.</h2>
              <p className="mt-6 max-w-md leading-relaxed text-muted-foreground">Not a promise about the future. A practical protection workflow built around real wallets and real assets.</p>
            </div>
            <div className="grid gap-0 border-t border-white/10">
              {features.map(({ icon: Icon, title, text }, index) => (
                <article key={title} className="grid gap-4 border-b border-white/10 py-7 sm:grid-cols-[48px_1fr]">
                  <div className="flex items-start justify-between sm:block"><Icon className="size-5 text-primary" strokeWidth={1.5} /><span className="font-mono text-[10px] text-muted-foreground sm:hidden">0{index + 1}</span></div>
                  <div><h3 className="font-display text-2xl font-medium tracking-[-0.03em]">{title}</h3><p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{text}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="security" className="border-t border-white/10 bg-[#090d10]">
          <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
            <div><div className="section-label">[ TRUST MINIMIZED ]</div><h2 className="mt-5 max-w-xl font-display text-4xl font-medium leading-tight tracking-[-0.05em] md:text-5xl">Protection without blind trust.</h2></div>
            <div className="grid gap-5">
              {[
                "Your recovery secret is generated on your device and never sent to QSHIFT.",
                "Your recovery destination is fixed before funds enter the vault.",
                "Emergency access never requires buying, holding or staking QSHIFT.",
              ].map((item) => <div key={item} className="flex gap-4 border-b border-white/10 pb-5 leading-relaxed"><Check className="mt-1 size-5 shrink-0 text-primary" /><span>{item}</span></div>)}
              <div className="flex gap-4 border-b border-white/10 pb-5 leading-relaxed text-muted-foreground"><X className="mt-1 size-5 shrink-0 text-[#ff6b5f]" /><span>No product can make an entire blockchain quantum-proof. QSHIFT protects only assets held in its confirmed vaults.</span></div>
            </div>
          </div>
        </section>
        <section id="token" className="border-t border-white/10">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-20 md:px-10 lg:grid-cols-2 lg:py-28">
            <div>
              <div className="section-label">[ QSHIFT UTILITY ]</div>
              <h2 className="mt-5 font-display text-4xl font-medium tracking-[-0.05em] md:text-5xl">Usage, not just a ticker.</h2>
              <p className="mt-6 max-w-lg leading-relaxed text-muted-foreground">On Solana, enabling vault monitoring burns 1 QSHIFT directly through the SPL Token program. Every activation is verified on-chain; emergency access never consumes the token.</p>
              <Link to="/app/token" className="mt-7 inline-flex min-h-12 items-center gap-2 text-primary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Inspect token utility <ArrowRight className="size-4" /></Link>
            </div>
            <div className="border-y border-white/10">
              {["Burn 1 QSHIFT per Solana monitoring activation", "Verify the owner, mint and amount on-chain", "Require a new burn for each reactivation", "Keep emergency access token-free"].map((item, index) => (
                <div key={item} className="flex min-h-16 items-center justify-between gap-4 border-b border-white/10 last:border-b-0"><span className="flex items-center gap-4"><span className="font-mono text-[10px] text-primary">0{index + 1}</span>{item}</span><LockKeyhole className="size-4 shrink-0 text-muted-foreground" /></div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-8 md:flex-row md:items-center md:justify-between md:px-10">
          <Logo />
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">QSHIFT is security software, not insurance. Review the risks and verify every transaction.</p>
          <Link to="/app" className="inline-flex min-h-11 items-center gap-2 text-sm text-primary">Open console <ArrowRight className="size-4" /></Link>
        </div>
      </footer>
    </div>
  );
}
