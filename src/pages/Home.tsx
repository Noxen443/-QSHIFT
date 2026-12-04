import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  CircleAlert,
  Clock3,
  Download,
  Eye,
  FileKey2,
  Flame,
  KeyRound,
  LockKeyhole,
  Menu,
  Route,
  ScanLine,
  ShieldCheck,
  WalletCards,
  X,
} from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MONITORING_BURN_QSHIFT, QSHIFT_TOTAL_SUPPLY } from "@contracts/qshift";
import { trpc } from "@/providers/trpc";

const navigation = [
  { href: "#problem", label: "The problem" },
  { href: "#flow", label: "The exit route" },
  { href: "#q-score", label: "Q-Score" },
  { href: "#token", label: "Token utility" },
];

const journey = [
  {
    label: "CREATE",
    title: "Generate the second factor locally.",
    text: "Your device creates a random recovery secret and salt. The recovery card is downloaded by you; the secret is not written to the QSHIFT database, server or logs.",
    meta: "LOCAL SECRET / OFFLINE CARD",
    icon: FileKey2,
  },
  {
    label: "LOCK",
    title: "Fix the destination before funds arrive.",
    text: "The recovery address and time delay become part of the vault setup. QSHIFT cannot redirect the vault to a platform wallet, and the destination cannot be swapped mid-recovery.",
    meta: "FIXED DESTINATION / NON-CUSTODIAL",
    icon: LockKeyhole,
  },
  {
    label: "EXIT",
    title: "Normal withdrawal needs owner + secret.",
    text: "The owner wallet alone is not enough. The recovery secret alone is not the owner. Both independent proofs must satisfy the vault before assets leave through the normal exit.",
    meta: "TWO PROOFS / ZERO QSHIFT REQUIRED",
    icon: KeyRound,
  },
  {
    label: "RECOVER",
    title: "Lost the owner key? Run the timed route.",
    text: "With the recovery secret, recovery can be requested and executed after the configured delay. Assets can only move to the destination fixed at creation. The vault closes after the exit.",
    meta: "TIME DELAY / PRE-SET DESTINATION",
    icon: Route,
  },
];

const faqs = [
  {
    question: "Does QSHIFT take custody of my crypto?",
    answer:
      "No. QSHIFT is a non-custodial protection workflow. Vault rules are enforced on-chain, the recovery secret is generated on your device and QSHIFT does not hold a master key that can move your assets.",
  },
  {
    question: "Do I need QSHIFT tokens to withdraw or recover?",
    answer:
      "Never. Normal withdrawal, timed recovery and disabling monitoring do not require buying, holding, staking or burning QSHIFT. The token is for monitoring activation, not emergency access.",
  },
  {
    question: "Does this make Solana or Ethereum quantum-proof?",
    answer:
      "No. No vault product can make an entire blockchain quantum-proof. QSHIFT adds an independent factor and a pre-set recovery route for assets in its confirmed vaults; it does not change either network's underlying cryptography.",
  },
  {
    question: "What works on mainnet today?",
    answer:
      "Read-only Solana and Ethereum mainnet Q-Score scans, public registry data and JSON report exports are available. Vault creation and burn-based monitoring activation remain unavailable until the official factory, program and mint are deployed or configured and the security review is complete.",
  },
  {
    question: "What happens if I lose the recovery card?",
    answer:
      "QSHIFT cannot recreate it. Keep the recovery card offline and separate from the owner wallet. Losing both owner access and the recovery secret can make vault assets inaccessible; no support agent or token payment can bypass the vault rules.",
  },
];

function ExitJourney() {
  const sectionRef = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const mobileLineRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      const rawProgress = Math.min(1, Math.max(0, -rect.top / travel));
      const progress = media.matches ? 1 : rawProgress;
      pathRef.current?.style.setProperty(
        "stroke-dashoffset",
        String(1 - progress)
      );
      if (mobileLineRef.current)
        mobileLineRef.current.style.transform = `scaleY(${progress})`;
      setActiveStep(current => {
        const next = media.matches ? 0 : Math.min(3, Math.floor(progress * 4));
        return current === next ? current : next;
      });
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const ActiveIcon = journey[activeStep].icon;

  return (
    <section
      id="flow"
      ref={sectionRef}
      className="home-section border-t border-white/10"
    >
      <div className="home-container py-20 md:py-28">
        <div className="grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:items-end">
          <div>
            <div className="section-label">[ THE EXIT ROUTE ]</div>
            <h2 className="home-heading mt-6 max-w-xl">
              Four moves.
              <br />
              No custodian.
            </h2>
          </div>
          <p className="max-w-xl text-base leading-relaxed text-white/60 md:text-lg lg:justify-self-end">
            Set the route while everything is calm. If the owner wallet is
            compromised or lost, the vault still follows rules you chose — not a
            support ticket, not a platform promise.
          </p>
        </div>

        <div className="mt-16 grid gap-12 lg:mt-24 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="hidden lg:block">
            <div className="sticky top-28">
              <div className="route-visual relative min-h-[580px] overflow-hidden border border-white/10 bg-[#0c0c0c]">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
                  <span>Vault state machine</span>
                  <span className="text-primary">0{activeStep + 1} / 04</span>
                </div>
                <svg
                  className="absolute inset-x-0 top-16 h-[440px] w-full"
                  viewBox="0 0 520 440"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M90 40V110C90 140 116 150 146 150H372C410 150 430 172 430 205V250C430 280 404 294 374 294H150C112 294 90 316 90 350V402"
                    stroke="rgba(255,255,255,.1)"
                    strokeWidth="2"
                  />
                  <path
                    ref={pathRef}
                    className="route-progress"
                    pathLength="1"
                    d="M90 40V110C90 140 116 150 146 150H372C410 150 430 172 430 205V250C430 280 404 294 374 294H150C112 294 90 316 90 350V402"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  {[40, 150, 294, 402].map((cy, index) => {
                    const cx = index === 1 ? 372 : index === 2 ? 150 : 90;
                    return (
                      <circle
                        key={cy}
                        cx={cx}
                        cy={cy}
                        r="7"
                        fill="#0c0c0c"
                        stroke={
                          index <= activeStep
                            ? "currentColor"
                            : "rgba(255,255,255,.25)"
                        }
                        strokeWidth="2"
                      />
                    );
                  })}
                </svg>
                <div className="absolute inset-x-8 bottom-8 top-24 flex flex-col justify-between">
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Current checkpoint
                    </span>
                    <ActiveIcon
                      className="size-6 text-primary"
                      strokeWidth={1.4}
                    />
                  </div>
                  <div className="ml-auto max-w-[230px] text-right">
                    <div className="home-display text-[clamp(4.8rem,8vw,7rem)] leading-none text-primary">
                      0{activeStep + 1}
                    </div>
                    <div className="mt-1 font-mono text-xs tracking-[0.18em] text-white">
                      {journey[activeStep].label}
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-white/50">
                      {journey[activeStep].meta}
                    </p>
                  </div>
                </div>
                <div className="absolute bottom-5 left-5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-white/35">
                  <span className="size-1.5 rounded-full bg-primary" /> Scroll
                  to trace the route
                </div>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute bottom-0 left-[15px] top-0 w-px bg-white/10 lg:hidden">
              <div
                ref={mobileLineRef}
                className="h-full w-full origin-top bg-primary"
              />
            </div>
            {journey.map(({ icon: Icon, ...step }, index) => (
              <article
                key={step.label}
                className="relative min-h-[52vh] border-b border-white/10 pb-16 pl-12 pt-2 last:border-b-0 lg:min-h-[62vh] lg:pl-0 lg:pt-16"
              >
                <span
                  className={`absolute left-0 top-1 grid size-8 place-items-center border bg-[#090909] font-mono text-[10px] lg:hidden ${index <= activeStep ? "border-primary text-primary" : "border-white/20 text-white/40"}`}
                >
                  0{index + 1}
                </span>
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
                    0{index + 1} / {step.label}
                  </span>
                  <Icon className="size-5 text-white/35" strokeWidth={1.4} />
                </div>
                <h3 className="mt-7 max-w-xl font-display text-3xl font-medium leading-[1.08] tracking-[-0.045em] md:text-5xl">
                  {step.title}
                </h3>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-white/55">
                  {step.text}
                </p>
                <div className="mt-8 inline-flex border-l border-primary pl-4 font-mono text-[10px] uppercase leading-relaxed tracking-[0.12em] text-white/45">
                  {step.meta}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const stats = trpc.qshift.publicStats.useQuery();
  const status = trpc.qshift.deploymentStatus.useQuery();
  const data = stats.data;

  return (
    <div className="home-v2 min-h-dvh overflow-clip bg-[#090909] text-[#fafafa]">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#090909]/90 backdrop-blur-xl">
        <div className="home-container flex h-[76px] items-center justify-between gap-4">
          <Logo />
          <nav
            className="hidden items-center gap-7 lg:flex"
            aria-label="Main navigation"
          >
            {navigation.map(item => (
              <a
                key={item.href}
                href={item.href}
                className="nav-link text-[13px]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <WalletButton />
            </div>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <button
                  className="grid size-11 cursor-pointer place-items-center border border-white/15 text-white transition-colors hover:border-primary/60 hover:text-primary lg:hidden"
                  aria-label="Open navigation"
                >
                  <Menu className="size-5" />
                </button>
              </SheetTrigger>
              <SheetContent className="home-v2 border-white/10 bg-[#0c0c0c] text-white">
                <SheetHeader>
                  <SheetTitle className="text-left font-display text-white">
                    Navigate QSHIFT
                  </SheetTitle>
                  <SheetDescription className="text-left text-white/50">
                    Explore the protection model or open the live console.
                  </SheetDescription>
                </SheetHeader>
                <nav
                  className="mt-8 border-t border-white/10"
                  aria-label="Mobile navigation"
                >
                  {navigation.map((item, index) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-16 items-center justify-between border-b border-white/10 text-lg transition-colors hover:text-primary"
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[10px] text-primary">
                        0{index + 1}
                      </span>
                    </a>
                  ))}
                  <Link
                    to="/app"
                    onClick={() => setMenuOpen(false)}
                    className="mt-6 flex min-h-12 items-center justify-between bg-primary px-5 font-medium text-[#111607]"
                  >
                    Open protection console <ArrowUpRight className="size-4" />
                  </Link>
                </nav>
                <div className="mt-8 sm:hidden">
                  <WalletButton />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main>
        <section className="home-hero relative flex min-h-[calc(100svh-76px)] flex-col overflow-hidden">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
            viewBox="0 0 1440 900"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden="true"
          >
            <path
              className="hero-geometry"
              d="M-80 720L280 360H510L790 80M650 940L1020 570H1240L1510 300"
              stroke="rgba(142,212,98,.22)"
              strokeWidth="1.2"
            />
            <path
              d="M0 180H1440M0 540H1440M360 0V900M1080 0V900"
              stroke="rgba(255,255,255,.035)"
              strokeWidth="1"
            />
            <circle cx="790" cy="80" r="6" fill="#090909" stroke="#8ed462" />
            <circle cx="1020" cy="570" r="6" fill="#090909" stroke="#8ed462" />
          </svg>
          <div className="home-container relative z-10 flex flex-1 flex-col py-8 md:py-12">
            <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.17em] text-white/45">
              <span className="flex items-center gap-2">
                <span className="live-dot size-1.5 rounded-full bg-primary" />{" "}
                Non-custodial protection layer
              </span>
              <span>Solana + Ethereum / Mainnet readers live</span>
            </div>

            <h1
              className="home-display home-hero-title mt-10 uppercase md:mt-14"
              aria-label="One key is not an exit plan"
            >
              <span className="block">One key.</span>
              <span className="home-outline block text-right">Is not</span>
              <span className="block text-primary">An exit plan.</span>
            </h1>

            <div className="mt-auto grid gap-8 pt-12 md:grid-cols-[1fr_1fr] md:items-end lg:grid-cols-[1.2fr_.8fr]">
              <div className="max-w-xl md:col-start-2">
                <p className="text-lg leading-relaxed text-white/70 md:text-xl">
                  An extra factor. A fixed recovery destination. A timed way out
                  when your primary wallet is cooked.
                </p>
                <p className="mt-4 text-sm leading-relaxed text-white/45">
                  Built for wallet loss today. Designed with future
                  cryptographic risk in mind — without pretending QSHIFT
                  rewrites Solana or Ethereum.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row md:flex-col xl:flex-row">
                  <Link to="/app/vaults?new=1" className="btn-primary group">
                    Build my exit plan{" "}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                  <Link to="/app/security" className="btn-secondary">
                    Scan any wallet <ScanLine className="size-4" />
                  </Link>
                </div>
              </div>
            </div>

            <a
              href="#problem"
              className="mt-10 flex min-h-11 items-center gap-3 self-start font-mono text-[10px] uppercase tracking-[0.16em] text-white/40 transition-colors hover:text-primary"
            >
              See how the exit works <ArrowDown className="size-3.5" />
            </a>
          </div>
        </section>

        <section
          aria-label="Live QSHIFT registry"
          className="border-y border-white/10 bg-[#0c0c0c]"
        >
          <div className="home-container grid grid-cols-2 lg:grid-cols-4">
            <div className="home-stat">
              <span>Confirmed vaults</span>
              <strong>
                {stats.isLoading ? "—" : (data?.confirmedVaults ?? 0)}
              </strong>
              <small>Verified registry only</small>
            </div>
            <div className="home-stat">
              <span>QSHIFT burned</span>
              <strong>
                {stats.isLoading ? "—" : (data?.burnedQshift ?? "0")}
              </strong>
              <small>Confirmed service events</small>
            </div>
            <div className="home-stat">
              <span>Token needed to exit</span>
              <strong>0</strong>
              <small>Withdrawal + recovery</small>
            </div>
            <div className="home-stat">
              <span>Networks read live</span>
              <strong className="text-[1.7rem] tracking-[-0.03em] md:text-3xl">
                SOL + ETH
              </strong>
              <small>Public mainnet data</small>
            </div>
          </div>
        </section>

        <section id="problem" className="home-section">
          <div className="home-container py-20 md:py-28 lg:py-36">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
              <div>
                <div className="section-label">[ THE REAL PROBLEM ]</div>
                <h2 className="home-heading mt-6">
                  Your bags can be safe.
                  <br />
                  Your access can still be cooked.
                </h2>
              </div>
              <div className="lg:pt-14">
                <p className="max-w-2xl text-xl leading-relaxed text-white/75 md:text-2xl">
                  One seed phrase. One hot wallet. One device. That is not a
                  security model — it is a single point of failure with a
                  portfolio attached.
                </p>
                <p className="mt-6 max-w-xl leading-relaxed text-white/50">
                  QSHIFT separates everyday wallet access from the ability to
                  empty a vault, then gives you a recovery route before an
                  emergency happens.
                </p>
              </div>
            </div>

            <div className="mt-16 grid border-y border-white/10 md:mt-24 md:grid-cols-3">
              <article className="home-risk-block">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-[#ff705d]">
                    TODAY / ACCESS LOSS
                  </span>
                  <WalletCards
                    className="size-5 text-[#ff705d]"
                    strokeWidth={1.4}
                  />
                </div>
                <h3>Lost phone. Compromised key. Wrong click.</h3>
                <p>
                  Normal life is already enough reason for a second factor and a
                  pre-set recovery path.
                </p>
              </article>
              <article className="home-risk-block">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-primary">
                    QSHIFT / RESPONSE
                  </span>
                  <ShieldCheck
                    className="size-5 text-primary"
                    strokeWidth={1.4}
                  />
                </div>
                <h3>Separate the keys. Fix the route.</h3>
                <p>
                  Make one compromised secret insufficient and keep the recovery
                  destination out of an attacker's control.
                </p>
              </article>
              <article className="home-risk-block">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-white/45">
                    TOMORROW / CRYPTO RISK
                  </span>
                  <Clock3 className="size-5 text-white/45" strokeWidth={1.4} />
                </div>
                <h3>Prepare without selling a countdown.</h3>
                <p>
                  Quantum risk is a design input, not a fake timer. QSHIFT
                  protects vault rules; it does not make a whole chain
                  quantum-proof.
                </p>
              </article>
            </div>
          </div>
        </section>

        <ExitJourney />

        <section
          id="q-score"
          className="border-t border-white/10 bg-[#f0f0ea] text-[#111111]"
        >
          <div className="home-container py-20 md:py-28 lg:py-36">
            <div className="grid gap-14 lg:grid-cols-[1.08fr_.92fr] lg:gap-24">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#4e7138]">
                  [ Q-SCORE / LIVE MAINNET READER ]
                </div>
                <h2 className="home-heading mt-6 max-w-3xl">
                  Know your setup before it becomes a horror story.
                </h2>
                <p className="mt-7 max-w-xl text-lg leading-relaxed text-black/60">
                  Paste a public Solana or Ethereum address. QSHIFT reads
                  balances, account activity and confirmed protection
                  registrations, then returns a readiness score with concrete
                  findings.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link
                    to="/app/security"
                    className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#111111] px-6 font-medium text-white transition-colors hover:bg-[#304f22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4e7138]"
                  >
                    Run a real mainnet scan <ArrowUpRight className="size-4" />
                  </Link>
                  <span className="inline-flex min-h-12 items-center justify-center gap-2 border border-black/15 px-5 font-mono text-[10px] uppercase tracking-[0.12em] text-black/55">
                    <Eye className="size-4" /> Read-only by design
                  </span>
                </div>
                <p className="mt-5 max-w-xl text-sm leading-relaxed text-black/50">
                  No wallet connection. No signature. No token approval. Q-Score
                  measures QSHIFT readiness — it is not a guarantee of wallet
                  security.
                </p>
              </div>

              <div className="qscore-console border border-black/15 bg-[#111111] text-white shadow-[16px_16px_0_rgba(17,17,17,.09)]">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 font-mono text-[10px] uppercase tracking-[0.15em] text-white/45">
                  <span>Q-Score / input contract</span>
                  <ScanLine className="size-4 text-primary" />
                </div>
                <div className="p-6 md:p-8">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                    Public address
                  </div>
                  <div className="mt-3 flex min-h-14 items-center border border-white/15 bg-white/[0.025] px-4 font-mono text-sm text-white/35">
                    Your SOL or ETH address
                  </div>
                  <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-6 border-y border-white/10 py-6">
                    {[
                      ["SIGNATURE", "NOT REQUIRED"],
                      ["APPROVAL", "NONE"],
                      ["NETWORK", "SOL / ETH"],
                      ["REPORT", "JSON EXPORT"],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <div className="font-mono text-[9px] tracking-[0.14em] text-white/35">
                          {label}
                        </div>
                        <div className="mt-2 font-mono text-xs text-primary">
                          {value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-7">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                      Observed on every completed scan
                    </div>
                    <div className="mt-4 grid gap-3 text-sm text-white/65">
                      {[
                        "Native balance and account kind",
                        "Public account activity",
                        "Confirmed and monitored vault registrations",
                        "Actionable readiness findings",
                      ].map(item => (
                        <div key={item} className="flex items-center gap-3">
                          <Check className="size-4 shrink-0 text-primary" />
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="mt-8 flex items-center gap-3 border-t border-white/10 pt-5 text-xs text-white/40">
                    <Download className="size-4 text-primary" /> Take the
                    report. Keep the alpha.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="security"
          className="home-section border-t border-white/10"
        >
          <div className="home-container py-20 md:py-28 lg:py-36">
            <div className="grid gap-12 lg:grid-cols-[.82fr_1.18fr] lg:gap-24">
              <div>
                <div className="section-label">[ TRUST MINIMIZED ]</div>
                <h2 className="home-heading mt-6">
                  Cool narrative.
                  <br />
                  Hard boundaries.
                </h2>
                <p className="mt-7 max-w-md leading-relaxed text-white/50">
                  Security should survive the marketing. These are the rules the
                  product is built around.
                </p>
                <div className="mt-10 hidden aspect-square max-w-[360px] place-items-center border border-white/10 lg:grid">
                  <div className="security-orbit relative grid size-48 place-items-center rounded-full border border-primary/25">
                    <div className="absolute inset-8 rounded-full border border-dashed border-white/15" />
                    <div className="grid size-24 place-items-center rounded-full border border-primary/50 bg-primary/5">
                      <ShieldCheck
                        className="size-9 text-primary"
                        strokeWidth={1.1}
                      />
                    </div>
                    <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 bg-[#090909] px-3 font-mono text-[9px] tracking-[0.12em] text-white/45">
                      OWNER
                    </span>
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 whitespace-nowrap bg-[#090909] px-3 font-mono text-[9px] tracking-[0.12em] text-white/45">
                      LOCAL SECRET
                    </span>
                    <span className="absolute -left-7 top-1/2 -translate-y-1/2 -rotate-90 bg-[#090909] px-3 font-mono text-[9px] tracking-[0.12em] text-white/45">
                      FIXED EXIT
                    </span>
                    <span className="absolute -right-7 top-1/2 -translate-y-1/2 rotate-90 bg-[#090909] px-3 font-mono text-[9px] tracking-[0.12em] text-white/45">
                      TIMELOCK
                    </span>
                  </div>
                </div>
              </div>
              <div className="border-t border-white/10">
                {[
                  {
                    icon: FileKey2,
                    title: "Your secret never becomes our database entry.",
                    text: "Generated locally. Held in your recovery card. Never sent to the QSHIFT backend, stored in its database or written to application logs.",
                  },
                  {
                    icon: LockKeyhole,
                    title: "The destination is locked before the danger.",
                    text: "Recovery always targets the address stored at creation. Nobody — including QSHIFT — can replace it with a new address during recovery.",
                  },
                  {
                    icon: KeyRound,
                    title: "One compromised factor is not the whole vault.",
                    text: "Normal withdrawal combines the owner wallet with the independent recovery secret. Timed recovery follows a separate path with the same fixed destination.",
                  },
                  {
                    icon: X,
                    title: "No token gate between you and your assets.",
                    text: "Withdrawal and recovery never need QSHIFT. Disabling monitoring is free. Security software should never hold your exit hostage.",
                  },
                  {
                    icon: CircleAlert,
                    title: "No fantasy claims about base-layer cryptography.",
                    text: "QSHIFT does not make Solana or Ethereum quantum-proof. It adds vault-level protection and recovery logic to assets explicitly placed inside.",
                  },
                ].map(({ icon: Icon, title, text }, index) => (
                  <article
                    key={title}
                    className="grid gap-4 border-b border-white/10 py-7 sm:grid-cols-[42px_1fr] md:py-8"
                  >
                    <div className="flex items-center justify-between sm:block">
                      <Icon
                        className={`size-5 ${index === 4 ? "text-[#ff705d]" : "text-primary"}`}
                        strokeWidth={1.4}
                      />
                      <span className="font-mono text-[9px] text-white/30 sm:hidden">
                        0{index + 1}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-medium tracking-[-0.025em] md:text-2xl">
                        {title}
                      </h3>
                      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/50 md:text-base">
                        {text}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="token" className="border-t border-white/10 bg-[#0c0c0c]">
          <div className="home-container py-20 md:py-28 lg:py-36">
            <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:gap-24">
              <div>
                <div className="section-label">
                  [ QSHIFT / UTILITY, NOT A TOLL ]
                </div>
                <h2 className="home-heading mt-6">
                  The token does work.
                  <br />
                  Your exit stays free.
                </h2>
                <p className="mt-7 max-w-xl text-lg leading-relaxed text-white/60">
                  Burn {MONITORING_BURN_QSHIFT} QSHIFT to activate monitoring
                  for a Solana vault. The owner signs the activation, the wallet
                  burns the token through the SPL Token program and QSHIFT
                  verifies the confirmed transaction.
                </p>
                <p className="mt-5 max-w-xl leading-relaxed text-white/40">
                  One canonical token on Solana. One planned supply. No second
                  QSHIFT supply on Ethereum and no proprietary bridge.
                </p>
                <Link
                  to="/app/token"
                  className="mt-8 inline-flex min-h-12 items-center gap-3 text-primary transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Inspect token utility <ArrowRight className="size-4" />
                </Link>
              </div>
              <div className="border-y border-white/10">
                <div className="grid grid-cols-2 border-b border-white/10">
                  <div className="border-r border-white/10 p-5 md:p-7">
                    <div className="data-label">Planned total supply</div>
                    <div className="home-display mt-4 text-4xl md:text-5xl">
                      {Number(QSHIFT_TOTAL_SUPPLY).toLocaleString("en-US")}
                    </div>
                    <p className="mt-2 text-xs text-white/35">
                      Launch configuration, not circulating supply
                    </p>
                  </div>
                  <div className="p-5 md:p-7">
                    <div className="data-label">Verified burned</div>
                    <div className="home-display mt-4 text-4xl text-primary md:text-5xl">
                      {stats.isLoading ? "—" : (data?.burnedQshift ?? "0")}
                    </div>
                    <p className="mt-2 text-xs text-white/35">
                      Confirmed on-chain service events
                    </p>
                  </div>
                </div>
                {[
                  {
                    icon: Flame,
                    title: "Burn",
                    text: `${MONITORING_BURN_QSHIFT} QSHIFT per Solana monitoring activation`,
                  },
                  {
                    icon: ShieldCheck,
                    title: "Verify",
                    text: "Owner, official mint, amount and confirmation",
                  },
                  {
                    icon: Bell,
                    title: "Monitor",
                    text: "Vault state and alerts while the monitoring page is open and visible",
                  },
                  {
                    icon: KeyRound,
                    title: "Exit",
                    text: "Always token-free, including every emergency path",
                  },
                ].map(({ icon: Icon, title, text }, index) => (
                  <div
                    key={title}
                    className="flex min-h-20 items-center gap-4 border-b border-white/10 px-1 last:border-b-0"
                  >
                    <span className="w-7 font-mono text-[10px] text-primary">
                      0{index + 1}
                    </span>
                    <Icon className="size-4 shrink-0 text-white/40" />
                    <div className="flex flex-1 flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <strong className="font-display text-lg font-medium">
                        {title}
                      </strong>
                      <span className="max-w-sm text-xs leading-relaxed text-white/45 sm:text-right">
                        {text}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div
              className={`mt-10 flex items-start gap-3 border p-5 text-sm leading-relaxed ${status.data?.qshiftToken ? "border-primary/25 bg-primary/5 text-white/65" : "border-[#ff705d]/25 bg-[#ff705d]/5 text-white/60"}`}
            >
              <CircleAlert
                className={`mt-0.5 size-4 shrink-0 ${status.data?.qshiftToken ? "text-primary" : "text-[#ff705d]"}`}
              />
              <p>
                <strong className="text-white">Current configuration:</strong>{" "}
                {status.isLoading
                  ? "Reading deployment status…"
                  : status.data?.qshiftToken
                    ? "The official QSHIFT mint is configured. Check the token console for the on-chain mint details."
                    : "The official QSHIFT mint is not configured yet, so burn activation is unavailable. No substitute token or simulated burn is accepted."}
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="live-status-title"
          className="border-t border-white/10"
        >
          <div className="home-container py-20 md:py-28">
            <div className="grid gap-8 lg:grid-cols-[.75fr_1.25fr] lg:gap-20">
              <div>
                <div className="section-label">[ NO VAPORWARE LABELS ]</div>
                <h2
                  id="live-status-title"
                  className="mt-6 font-display text-4xl font-medium leading-[1.05] tracking-[-0.05em] md:text-5xl"
                >
                  Live means live.
                  <br />
                  Pending means pending.
                </h2>
              </div>
              <div className="grid gap-8 md:grid-cols-2">
                <div className="border-t border-primary pt-5">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
                    <Check className="size-4" /> Available now
                  </div>
                  <ul className="mt-6 space-y-4 text-sm leading-relaxed text-white/60">
                    <li>Solana + Ethereum mainnet Q-Score</li>
                    <li>Public address scans without signatures</li>
                    <li>Downloadable JSON scan reports</li>
                    <li>Public confirmed-vault and burn registry</li>
                  </ul>
                </div>
                <div className="border-t border-[#ff705d] pt-5">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#ff705d]">
                    <Clock3 className="size-4" /> Awaiting official
                    configuration
                  </div>
                  <ul className="mt-6 space-y-4 text-sm leading-relaxed text-white/60">
                    <li>
                      Ethereum factory:{" "}
                      {status.data?.ethereumVaults
                        ? "configured"
                        : "not configured"}
                    </li>
                    <li>
                      Solana vault program:{" "}
                      {status.data?.solanaVaults
                        ? "configured"
                        : "not configured"}
                    </li>
                    <li>
                      QSHIFT mint:{" "}
                      {status.data?.qshiftToken
                        ? "configured"
                        : "not configured"}
                    </li>
                    <li>
                      Security review required before accepting real funds
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 bg-[#0c0c0c]">
          <div className="home-container grid gap-12 py-20 md:py-28 lg:grid-cols-[.72fr_1.28fr] lg:gap-24">
            <div>
              <div className="section-label">[ DEGEN-PROOF EXPLANATIONS ]</div>
              <h2 className="home-heading mt-6">
                Questions.
                <br />
                Straight answers.
              </h2>
              <p className="mt-6 max-w-sm leading-relaxed text-white/45">
                No custody ambiguity. No token-gated rescue. No magic quantum
                shield.
              </p>
            </div>
            <div className="border-t border-white/10">
              {faqs.map((item, index) => (
                <details
                  key={item.question}
                  className="home-faq group border-b border-white/10"
                >
                  <summary className="flex min-h-20 cursor-pointer list-none items-center gap-5 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                    <span className="font-mono text-[10px] text-primary">
                      0{index + 1}
                    </span>
                    <span className="flex-1 font-display text-lg font-medium tracking-[-0.02em] md:text-xl">
                      {item.question}
                    </span>
                    <ChevronDown className="size-5 shrink-0 text-white/40 transition-transform duration-200 group-open:rotate-180 group-open:text-primary" />
                  </summary>
                  <p className="max-w-2xl pb-7 pl-9 pr-8 text-sm leading-relaxed text-white/55 md:text-base">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-primary text-[#111607]">
          <div className="home-container py-16 md:py-24">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-black/55">
              YOUR NEXT BLOCK / YOUR CALL
            </div>
            <div className="mt-7 grid gap-10 lg:grid-cols-[1.25fr_.75fr] lg:items-end">
              <h2 className="home-display max-w-5xl text-[clamp(3.4rem,8.5vw,8rem)] uppercase leading-[.84] tracking-[-0.055em]">
                Do not wait for the worst transaction of your life.
              </h2>
              <div className="lg:justify-self-end">
                <p className="max-w-md text-base leading-relaxed text-black/65">
                  Start with a free read-only scan. See the setup. Understand
                  the route. Then decide what belongs behind stronger rules.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
                  <Link
                    to="/app/security"
                    className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#111111] px-6 font-medium text-white transition-colors hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    Check my wallet <ScanLine className="size-4" />
                  </Link>
                  <Link
                    to="/app"
                    className="inline-flex min-h-12 items-center justify-center gap-3 border border-black/25 px-6 font-medium transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black"
                  >
                    Open console <ArrowUpRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#090909]">
        <div className="home-container flex flex-col gap-6 py-8 md:flex-row md:items-center md:justify-between">
          <Logo />
          <p className="max-w-xl text-sm leading-relaxed text-white/40">
            QSHIFT is security software, not insurance. Verify every
            transaction, protect both factors and review the deployment status
            before use.
          </p>
          <Link
            to="/app"
            className="inline-flex min-h-11 items-center gap-2 text-sm text-primary transition-colors hover:text-white"
          >
            Open console <ArrowRight className="size-4" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
