import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  Bell,
  Database,
  FileKey2,
  Flame,
  KeyRound,
  LockKeyhole,
  Route,
  ScanLine,
  ShieldCheck,
  TimerReset,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

type ArchitectureStep = {
  id: string;
  nav: string;
  eyebrow: string;
  title: string;
  body: string;
  icon: LucideIcon;
  details: Array<{ label: string; text: string }>;
  readout: string;
  tags: string[];
};

const steps: ArchitectureStep[] = [
  {
    id: "local-material",
    nav: "Local material",
    eyebrow: "01 / YOUR DEVICE",
    title: "Two random values are born locally. Only a commitment leaves.",
    body: "Your browser uses crypto.getRandomValues to create a 32-byte recovery secret and a separate 32-byte salt. The secret belongs in your offline recovery card — not in a QSHIFT account, database or support chat.",
    icon: FileKey2,
    details: [
      { label: "YOU DO", text: "Choose a separate recovery address and a delay, then download and store the recovery card offline." },
      { label: "QSHIFT DOES", text: "Derive the commitment and future vault address in the browser before asking for any signature." },
      { label: "HARD LIMIT", text: "If you lose owner access and the recovery card, QSHIFT cannot recreate either one or rescue the vault." },
    ],
    readout: "LOCAL: SECRET + SALT  /  EXPORTED: COMMITMENT ONLY",
    tags: ["LOCAL ENTROPY", "OFFLINE CARD", "NO CUSTODY"],
  },
  {
    id: "vault-address",
    nav: "Vault address",
    eyebrow: "02 / DETERMINISTIC ADDRESS",
    title: "The vault has an address before the transaction creates it.",
    body: "The same inputs always point to the same vault. Solana derives a program-derived address. Ethereum predicts a CREATE2 contract address. You can inspect the destination and future vault before signing creation.",
    icon: Route,
    details: [
      { label: "SOLANA", text: "The PDA uses the seeds vault + owner + salt, derived for the configured official program." },
      { label: "ETHEREUM", text: "CREATE2 combines the official factory, salt and initialization code containing owner, recovery and delay." },
      { label: "HARD LIMIT", text: "A predicted address is not a live vault. Creation stays unavailable until the official deployment is configured." },
    ],
    readout: "SOL: PDA  /  ETH: CREATE2  /  SAME INPUTS → SAME VAULT",
    tags: ["SOLANA PDA", "ETH CREATE2", "REVIEW BEFORE SIGNING"],
  },
  {
    id: "onchain-rules",
    nav: "On-chain rules",
    eyebrow: "03 / VAULT CREATION",
    title: "The chain stores proof of your rules — never the secret itself.",
    body: "The commitment binds the secret to the specific vault and recovery destination. Owner, fixed recovery address, delay and commitment become vault state. QSHIFT registers the vault only after checking the confirmed transaction and on-chain data.",
    icon: LockKeyhole,
    details: [
      { label: "YOU SIGN", text: "One creation transaction with the exact recovery destination, delay, commitment and predicted vault shown for review." },
      { label: "VERIFY", text: "Ethereum checks the official factory event and deployed code; Solana checks the transaction, PDA owner and account layout." },
      { label: "HARD LIMIT", text: "An unconfirmed or mismatched vault is not counted in the public registry. The backend never receives the recovery secret." },
    ],
    readout: "ON-CHAIN: OWNER + RECOVERY + DELAY + COMMITMENT",
    tags: ["CONFIRMED TX", "FIXED DESTINATION", "VERIFIED REGISTRY"],
  },
  {
    id: "normal-exit",
    nav: "Normal exit",
    eyebrow: "04 / IMMEDIATE WITHDRAWAL",
    title: "Owner wallet plus secret. One fixed exit. Vault closed.",
    body: "For an immediate withdrawal, the connected wallet must be the vault owner and the transaction must include the matching recovery secret. One factor alone is insufficient. A completed exit sends assets to the recovery destination fixed at creation.",
    icon: KeyRound,
    details: [
      { label: "PROOF 01", text: "The owner wallet signs the withdrawal. The recovery secret by itself cannot use this immediate owner path." },
      { label: "PROOF 02", text: "The contract recomputes the commitment from the secret, vault and fixed recovery address before releasing assets." },
      { label: "EXIT SCOPE", text: "Ethereum includes native ETH and ERC-20 contracts you explicitly list. This Solana release handles native SOL, not general SPL sweeping." },
    ],
    readout: "WITHDRAW = OWNER SIGNATURE + SECRET  /  QSHIFT REQUIRED = 0",
    tags: ["TWO PROOFS", "FIXED RECIPIENT", "CLOSES AFTER EXIT"],
  },
  {
    id: "timed-recovery",
    nav: "Timed recovery",
    eyebrow: "05 / LOST OWNER KEY",
    title: "Recovery trades instant access for a route you locked in advance.",
    body: "The recovery secret can start a timed request without the owner wallet. After the configured delay, the secret authorizes execution. Another wallet may pay the transaction fees, but nobody can choose a different recipient.",
    icon: TimerReset,
    details: [
      { label: "REQUEST", text: "The matching secret writes the recovery timestamp on-chain. This starts the delay; it does not move assets immediately." },
      { label: "EXECUTE", text: "After the delay, the secret is checked again. Native assets and any listed Ethereum tokens go only to the fixed recovery address." },
      { label: "HARD LIMIT", text: "No support override, destination swap or QSHIFT payment can skip the timelock. The vault closes after the completed exit." },
    ],
    readout: "REQUEST → WAIT FOR DELAY → EXECUTE → FIXED DESTINATION",
    tags: ["TIMELOCK", "PERMISSIONLESS PAYER", "NO DESTINATION SWAP"],
  },
  {
    id: "token-utility",
    nav: "Token utility",
    eyebrow: "06 / QSHIFT UTILITY",
    title: "The token activates a service. It never buys back access to your assets.",
    body: "For a vault on Ethereum or Solana, monitoring activation uses a confirmed burn of 1 QSHIFT on Elysium that names the vault. The owner also signs a single-use authorization challenge. The verified burn becomes one credit and is marked consumed when activation completes.",
    icon: Flame,
    details: [
      { label: "BURN", text: "An EVM wallet burns the ERC-20 on Elysium with the vault's address written into the transaction. The backend checks the official token contract, the confirmed receipt, the vault tag and a burn of at least 1 QSHIFT." },
      { label: "CONSUME", text: "A single-use, five-minute signature challenge and the burn credit are consumed together so the same authorization cannot activate twice." },
      { label: "HARD LIMIT", text: "Withdrawal, recovery and disabling monitoring require zero QSHIFT. There is one canonical supply, on Elysium, and no proprietary token bridge." },
    ],
    readout: "1 QSHIFT BURN → 1 VERIFIED CREDIT → 1 ACTIVATION",
    tags: ["ELYSIUM BURN", "SINGLE-USE CREDIT", "EXIT STAYS FREE"],
  },
  {
    id: "monitoring",
    nav: "Monitoring",
    eyebrow: "07 / VAULT WATCH",
    title: "Monitoring reads the vault while the page is open — not behind your back.",
    body: "You can request a check manually. While the monitoring page is open and visible, eligible vaults are checked every 60 seconds. A critical alert is created only when a recovery request is confirmed on-chain.",
    icon: Bell,
    details: [
      { label: "READ", text: "The backend reads the actual Ethereum contract state or Solana vault account and synchronizes active, recovery or closed status." },
      { label: "ALERT", text: "A newly confirmed recovery transition creates an in-console alert with the vault address and fixed-destination warning." },
      { label: "HARD LIMIT", text: "This is not a continuously running third-party watchtower. Closing or hiding the page stops the automatic 60-second checks." },
    ],
    readout: "PAGE VISIBLE + MONITORING ENABLED → CHECK EVERY 60 SECONDS",
    tags: ["ON-CHAIN STATE", "IN-CONSOLE ALERTS", "NO FAKE WATCHTOWER"],
  },
  {
    id: "public-intelligence",
    nav: "Q-Score + registry",
    eyebrow: "08 / PUBLIC INTELLIGENCE",
    title: "Public mainnet data becomes a readiness report, not security theater.",
    body: "Paste a public Solana or Ethereum address. Q-Score reads native balance, account kind, public activity and confirmed QSHIFT registrations, then produces concrete findings and a downloadable JSON report. No wallet connection is needed.",
    icon: ScanLine,
    details: [
      { label: "INPUT", text: "Only a public address. No signature, token approval or wallet connection is required for the read-only scan." },
      { label: "SOURCES", text: "Solana and Ethereum mainnet readers plus the registry of confirmed vaults and confirmed monitoring burn events." },
      { label: "HARD LIMIT", text: "Q-Score measures QSHIFT readiness; it does not guarantee wallet security. Pending deployments remain visibly marked pending." },
    ],
    readout: "PUBLIC ADDRESS + MAINNET READERS + VERIFIED REGISTRY → JSON REPORT",
    tags: ["READ-ONLY", "SOL + ETH MAINNET", "NO FABRICATED METRICS"],
  },
];

function Node({
  x,
  y,
  w = 180,
  h = 68,
  title,
  subtitle,
  tone = "default",
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  title: string;
  subtitle?: string;
  tone?: "default" | "accent" | "danger" | "muted";
}) {
  return (
    <g className={`arch-node arch-node--${tone}`}>
      <rect x={x} y={y} width={w} height={h} />
      <text x={x + 14} y={y + 27} className="arch-node-title">{title}</text>
      {subtitle && <text x={x + 14} y={y + 48} className="arch-node-subtitle">{subtitle}</text>}
    </g>
  );
}

function Flow({ d, end, tone = "default", dashed = false }: { d: string; end: [number, number]; tone?: "default" | "accent" | "danger"; dashed?: boolean }) {
  return (
    <g className={`arch-flow arch-flow--${tone}`}>
      <path d={d} strokeDasharray={dashed ? "5 7" : undefined} />
      <circle cx={end[0]} cy={end[1]} r="4" />
    </g>
  );
}

function Note({ x, y, children, tone = "default" }: { x: number; y: number; children: ReactNode; tone?: "default" | "accent" | "danger" }) {
  return <text x={x} y={y} className={`arch-note arch-note--${tone}`}>{children}</text>;
}

function DiagramScene({ step }: { step: number }) {
  switch (step) {
    case 0:
      return <>
        <Node x={245} y={35} w={210} title="YOUR BROWSER" subtitle="crypto.getRandomValues" tone="accent" />
        <Flow d="M300 103V135H130V170" end={[130, 170]} tone="accent" />
        <Flow d="M350 103V170" end={[350, 170]} tone="accent" />
        <Flow d="M400 103V135H565V170" end={[565, 170]} tone="accent" />
        <Node x={30} y={170} w={200} title="RECOVERY SECRET" subtitle="32 random bytes · local" />
        <Node x={250} y={170} w={200} title="VAULT SALT" subtitle="32 random bytes · local" />
        <Node x={470} y={170} w={200} title="OFFLINE CARD" subtitle="Download + store" tone="accent" />
        <Flow d="M350 238V300" end={[350, 300]} />
        <Node x={245} y={300} w={210} title="COMMITMENT" subtitle="Hash leaves the device" tone="accent" />
        <Note x={32} y={322} tone="danger">SECRET → SERVER</Note>
        <Flow d="M32 340H205" end={[205, 340]} tone="danger" dashed />
        <path d="M45 330L65 350M65 330L45 350" className="arch-cross" />
        <Note x={32} y={374}>NEVER STORED. NEVER LOGGED.</Note>
      </>;
    case 1:
      return <>
        <Node x={25} y={55} w={170} title="OWNER" subtitle="Public wallet" />
        <Node x={25} y={165} w={170} title="SALT" subtitle="32 bytes" />
        <Node x={25} y={275} w={170} title="RECOVERY + DELAY" subtitle="Chosen in advance" />
        <Flow d="M195 89H235V195H265" end={[265, 195]} />
        <Flow d="M195 199H265" end={[265, 199]} />
        <Flow d="M195 309H235V205H265" end={[265, 205]} />
        <Node x={265} y={155} w={195} h={90} title="FUTURE VAULT" subtitle="Predict before signing" tone="accent" />
        <Flow d="M460 180H500V105H520" end={[520, 105]} tone="accent" />
        <Flow d="M460 220H500V285H520" end={[520, 285]} tone="accent" />
        <Node x={520} y={70} w={155} title="SOLANA PDA" subtitle="vault + owner + salt" />
        <Node x={520} y={250} w={155} title="ETH CREATE2" subtitle="factory + salt + code" />
        <Note x={265} y={390} tone="accent">PREDICTED ≠ DEPLOYED</Note>
      </>;
    case 2:
      return <>
        <Node x={20} y={175} w={165} title="SIGNED CREATION" subtitle="Owner transaction" />
        <Flow d="M185 209H230" end={[230, 209]} tone="accent" />
        <rect x="230" y="45" width="245" height="330" className="arch-vault-shell" />
        <Note x={250} y={75} tone="accent">VAULT STATE / ON-CHAIN</Note>
        <Node x={250} y={95} w={205} h={55} title="OWNER" subtitle="Public key" />
        <Node x={250} y={160} w={205} h={55} title="RECOVERY" subtitle="Fixed destination" />
        <Node x={250} y={225} w={205} h={55} title="COMMITMENT" subtitle="Secret hash · not secret" tone="accent" />
        <Node x={250} y={290} w={205} h={55} title="DELAY" subtitle="Recovery timelock" />
        <Flow d="M475 209H515" end={[515, 209]} tone="accent" />
        <Node x={515} y={175} w={165} title="VERIFIED ENTRY" subtitle="Confirmed data only" tone="accent" />
        <Note x={515} y={280}>NO MATCH = NO REGISTRY</Note>
      </>;
    case 3:
      return <>
        <Node x={20} y={70} w={175} title="OWNER WALLET" subtitle="Must sign" tone="accent" />
        <Node x={20} y={270} w={175} title="RECOVERY SECRET" subtitle="Must match" tone="accent" />
        <Flow d="M195 104H240V185H270" end={[270, 185]} tone="accent" />
        <Flow d="M195 304H240V215H270" end={[270, 215]} tone="accent" />
        <Node x={270} y={155} w={180} h={90} title="VAULT POLICY" subtitle="Check both proofs" tone="accent" />
        <Flow d="M450 180H495V105H520" end={[520, 105]} tone="accent" />
        <Flow d="M450 220H495V295H520" end={[520, 295]} />
        <Node x={520} y={70} w={160} title="FIXED RECOVERY" subtitle="Only recipient" tone="accent" />
        <Node x={520} y={260} w={160} title="VAULT CLOSED" subtitle="Exit completed" />
        <Note x={270} y={375} tone="accent">QSHIFT TOKEN REQUIRED: 0</Note>
      </>;
    case 4:
      return <>
        <Node x={20} y={125} w={180} title="01 · REQUEST" subtitle="Secret starts timestamp" />
        <Node x={260} y={125} w={180} title="02 · TIMELOCK" subtitle="Configured delay runs" tone="accent" />
        <Node x={500} y={125} w={180} title="03 · EXECUTE" subtitle="Secret checked again" />
        <Flow d="M200 159H260" end={[260, 159]} />
        <Flow d="M440 159H500" end={[500, 159]} />
        <rect x="200" y="235" width="300" height="5" className="arch-time-track" />
        <rect x="200" y="235" width="300" height="5" className="arch-time-progress" />
        <Note x={200} y={265}>REQUESTED AT</Note>
        <Note x={500} y={265}>AVAILABLE AT</Note>
        <Flow d="M590 193V300" end={[590, 300]} tone="accent" />
        <Node x={475} y={300} w={205} title="FIXED DESTINATION" subtitle="Any payer · same recipient" tone="accent" />
        <Note x={20} y={345} tone="danger">NO INSTANT EXIT</Note>
        <Note x={20} y={375}>NO SUPPORT OVERRIDE · NO TOKEN GATE</Note>
      </>;
    case 5:
      return <>
        <Node x={20} y={60} w={170} title="1 QSHIFT" subtitle="ERC-20 on Elysium" tone="accent" />
        <Node x={20} y={250} w={170} title="OWNER CHALLENGE" subtitle="Single use · 5 minutes" />
        <Flow d="M190 94H235V175H265" end={[265, 175]} tone="accent" />
        <Flow d="M190 284H235V215H265" end={[265, 215]} />
        <Node x={265} y={145} w={190} h={90} title="VERIFY BURN" subtitle="Confirmed Elysium receipt" tone="accent" />
        <Flow d="M455 190H505" end={[505, 190]} tone="accent" />
        <Node x={505} y={145} w={175} h={90} title="1 CREDIT" subtitle="Consumed on activation" tone="accent" />
        <Note x={265} y={290}>TOKEN ✓  VAULT TAG ✓  AMOUNT ✓</Note>
        <Note x={265} y={318}>CONFIRMATION ✓  SINGLE USE ✓</Note>
        <Note x={265} y={382} tone="accent">WITHDRAW / RECOVER / DISABLE: 0 QSHIFT</Note>
      </>;
    case 6:
      return <>
        <Node x={20} y={155} w={170} title="CONFIRMED VAULT" subtitle="Monitoring enabled" />
        <Flow d="M190 189H250" end={[250, 189]} />
        <Node x={250} y={145} w={190} h={90} title="READ ON-CHAIN" subtitle="Every 60s when visible" tone="accent" />
        <Flow d="M440 189H500" end={[500, 189]} tone="accent" />
        <Node x={500} y={145} w={180} h={90} title="RECOVERY ALERT" subtitle="Only confirmed transition" tone="accent" />
        <Node x={250} y={35} w={190} title="PAGE VISIBILITY" subtitle="Open + visible" />
        <Flow d="M345 103V145" end={[345, 145]} />
        <Note x={250} y={295}>ACTIVE / RECOVERY / CLOSED</Note>
        <Note x={250} y={328}>MANUAL CHECK ALSO AVAILABLE</Note>
        <Note x={20} y={395} tone="danger">NOT A 24/7 BACKGROUND WATCHTOWER</Note>
      </>;
    default:
      return <>
        <Node x={20} y={155} w={170} title="PUBLIC ADDRESS" subtitle="No wallet connection" tone="accent" />
        <Flow d="M190 174H225V85H250" end={[250, 85]} />
        <Flow d="M190 189H250" end={[250, 189]} />
        <Flow d="M190 204H225V295H250" end={[250, 295]} />
        <Node x={250} y={50} w={180} title="SOL + ETH READERS" subtitle="Balance · kind · activity" />
        <Node x={250} y={155} w={180} title="Q-SCORE LOGIC" subtitle="Readiness findings" tone="accent" />
        <Node x={250} y={260} w={180} title="VERIFIED REGISTRY" subtitle="Confirmed events only" />
        <Flow d="M430 189H500" end={[500, 189]} tone="accent" />
        <Node x={500} y={145} w={180} h={90} title="JSON REPORT" subtitle="Findings + export" tone="accent" />
        <Note x={20} y={375}>NO SIGNATURE · NO APPROVAL · READ-ONLY</Note>
        <Note x={500} y={290} tone="accent">READINESS ≠ GUARANTEE</Note>
      </>;
  }
}

function ArchitectureDiagram({ step }: { step: number }) {
  return (
    <svg className="architecture-svg" viewBox="0 0 700 440" fill="none" aria-hidden="true">
      <path d="M0 20H700M0 420H700" className="arch-grid-line" />
      <path d="M15 0V440M685 0V440" className="arch-grid-line" />
      <DiagramScene step={step} />
    </svg>
  );
}

export function SystemArchitecture() {
  const sectionRef = useRef<HTMLElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const sectionRect = section.getBoundingClientRect();
      const travel = Math.max(1, sectionRect.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -sectionRect.top / travel));
      progressRef.current?.style.setProperty("transform", `scaleX(${progress})`);

      const focus = window.innerHeight * (window.innerWidth < 1024 ? 0.58 : 0.5);
      let nearest = 0;
      let nearestDistance = Number.POSITIVE_INFINITY;
      let chapterProgress = 0;
      stepRefs.current.forEach((article, index) => {
        if (!article) return;
        const rect = article.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const distance = Math.abs(center - focus);
        if (distance < nearestDistance) {
          nearest = index;
          nearestDistance = distance;
          chapterProgress = Math.min(1, Math.max(0, (focus - rect.top) / Math.max(1, rect.height)));
        }
      });
      visualRef.current?.style.setProperty("--chapter-progress", String(reducedMotion.matches ? 1 : chapterProgress));
      setActiveStep(current => current === nearest ? current : nearest);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reducedMotion.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reducedMotion.removeEventListener("change", schedule);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  function goToStep(index: number) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stepRefs.current[index]?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  }

  const active = steps[activeStep];

  return (
    <section id="flow" ref={sectionRef} className="architecture-section" aria-labelledby="architecture-title">
      <div className="home-container pb-14 pt-20 md:pb-20 md:pt-28 lg:pt-36">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_.85fr] lg:items-end lg:gap-20">
          <div>
            <div className="section-label">[ SYSTEM, LAYER BY LAYER ]</div>
            <h2 id="architecture-title" className="home-heading mt-6 max-w-4xl">
              Do not trust the stack.
              <br />
              See how it fits.
            </h2>
          </div>
          <div className="lg:justify-self-end">
            <p className="max-w-xl text-base leading-relaxed text-white/60 md:text-lg">
              Scroll through the machine. Each chapter adds one layer: what you do, what QSHIFT verifies and which rule nobody can bypass.
            </p>
            <div className="mt-6 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-primary">
              <ArrowDown className="size-4" /> Scroll to assemble the system
            </div>
          </div>
        </div>
      </div>

      <div className="architecture-scroll-progress" aria-hidden="true"><div ref={progressRef} /></div>

      <div className="home-container architecture-layout">
        <aside className="architecture-sticky" aria-label="Interactive QSHIFT system diagram">
          <div ref={visualRef} className="architecture-visual">
            <div className="architecture-visual-head">
              <span>QSHIFT / EXPLODED SYSTEM MAP</span>
              <span className="text-primary">0{activeStep + 1} / 08</span>
            </div>
            <div className="architecture-scenes">
              {steps.map((step, index) => (
                <div key={step.id} className={`architecture-scene ${index === activeStep ? "is-active" : ""}`} aria-hidden={index !== activeStep}>
                  <ArchitectureDiagram step={index} />
                </div>
              ))}
            </div>
            <div className="architecture-readout" aria-live="polite">
              <span>CURRENT STATE</span>
              <p>{active.readout}</p>
            </div>
            <nav className="architecture-step-nav" aria-label="System chapters">
              {steps.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => goToStep(index)}
                  className={index === activeStep ? "is-active" : ""}
                  aria-label={`Go to chapter ${index + 1}: ${step.nav}`}
                  aria-current={index === activeStep ? "step" : undefined}
                >
                  0{index + 1}
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <div className="architecture-steps">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <article
                key={step.id}
                id={`system-${step.id}`}
                ref={element => { stepRefs.current[index] = element; }}
                className={`architecture-step ${index === activeStep ? "is-active" : ""}`}
                aria-labelledby={`${step.id}-title`}
              >
                <div className="architecture-step-heading">
                  <span>{step.eyebrow}</span>
                  <Icon className="size-5" strokeWidth={1.4} />
                </div>
                <h3 id={`${step.id}-title`}>{step.title}</h3>
                <p className="architecture-step-body">{step.body}</p>
                <div className="architecture-mobile-diagram"><ArchitectureDiagram step={index} /></div>
                <div className="architecture-step-details">
                  {step.details.map(detail => (
                    <div key={detail.label}>
                      <span>{detail.label}</span>
                      <p>{detail.text}</p>
                    </div>
                  ))}
                </div>
                <div className="architecture-step-tags">
                  {step.tags.map(tag => <span key={tag}>{tag}</span>)}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="home-container pb-20 pt-8 md:pb-28">
        <div className="architecture-truth">
          <ShieldCheck className="size-6 shrink-0 text-primary" strokeWidth={1.4} />
          <div>
            <span>THE WHOLE POINT</span>
            <p>Local secrets. Deterministic vaults. On-chain rules. Verified service events. Every layer has a job — and every layer has a visible limit.</p>
          </div>
          <div className="architecture-truth-icons" aria-hidden="true"><WalletCards /><Database /><LockKeyhole /></div>
        </div>
      </div>
    </section>
  );
}
