import { useEffect, type ReactNode } from "react";
import { ArrowLeft, ExternalLink, Printer, ShieldAlert } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/Logo";
import { trpc } from "@/providers/trpc";

// Same content as docs/EMERGENCY-EXIT.md. Keep both in sync.
const REPO_URL = "https://github.com/Noxen443/-QSHIFT";
const DOC_URL = `${REPO_URL}/blob/master/docs/EMERGENCY-EXIT.md`;
const ZIP_URL = `${REPO_URL}/archive/refs/heads/master.zip`;

const prose =
  "text-[15px] leading-relaxed text-white/70 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-white [&_h3]:mt-10 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-medium [&_h3]:text-white [&_li]:mt-2 [&_li]:pl-1 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_strong]:font-medium [&_strong]:text-white [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&>:first-child]:mt-0";

// Printed copies are what users keep when the site is gone: force black on white.
const printStyles = `@media print {
  .exit-guide, .exit-guide * { color: #000 !important; background: transparent !important; border-color: #999 !important; }
  .exit-guide { background: #fff !important; }
  .exit-noprint { display: none !important; }
  .exit-guide pre { white-space: pre-wrap; word-break: break-all; }
  .exit-guide a[href^="http"]::after { content: " (" attr(href) ")"; font-size: 0.85em; }
  .exit-guide section, .exit-guide table, .exit-guide pre { break-inside: avoid; }
}`;

function C({ children }: { children: ReactNode }) {
  return <code className="bg-white/[0.06] px-1.5 py-0.5 font-mono text-[0.88em] text-white [overflow-wrap:anywhere]">{children}</code>;
}

function Cmd({ children }: { children: string }) {
  return (
    <pre className="mt-4 overflow-x-auto border border-white/10 bg-white/[0.03] p-4 font-mono text-[13px] leading-relaxed text-white/85">
      <code>{children}</code>
    </pre>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
        <thead>
          <tr>{head.map((cell) => <th key={cell} className="border-b border-white/15 py-3 pr-4 font-mono text-[10px] font-normal uppercase tracking-[0.14em] text-white/45">{cell}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>{row.map((cell, cellIndex) => <td key={cellIndex} className="border-b border-white/10 py-3 pr-4 align-top">{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <div role="note" className="mt-5 flex gap-3 border border-destructive/40 bg-destructive/[0.06] p-4 text-sm leading-relaxed text-white/75">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
      <div>{children}</div>
    </div>
  );
}

const sections: { id: string; title: string; content: ReactNode }[] = [
  {
    id: "safety",
    title: "Read this first: safety",
    content: (
      <ul>
        <li><strong>QSHIFT will never DM you.</strong> No one from QSHIFT will message you on Telegram, Discord, X or anywhere else to "help" with a recovery. Alert emails come only from an @quantumshift.fast address, only if you turned them on, and never ask for your recovery secret, seed phrase or private key. Anyone who asks for them is a scammer.</li>
        <li><strong>Never give your recovery secret, seed phrase or private key to anyone.</strong> Never type the secret into a website you do not trust. In this guide the only website where you type it is <strong>etherscan.io</strong> (check the spelling in the address bar), on the <strong>Write Contract</strong> tab of <strong>your own vault address</strong>.</li>
        <li><strong>The recovery destination is fixed.</strong> Anyone who says they can send your vault funds to a different address, or "unlock" them for a fee, is lying.</li>
        <li><strong>Your secret becomes public once used.</strong> Starting a recovery or withdrawing puts the secret on the blockchain. That is expected and safe: it can only ever send funds to the fixed destination, and the vault closes.</li>
        <li><strong>Check every address character by character</strong> before you confirm anything in your wallet.</li>
      </ul>
    ),
  },
  {
    id: "what-you-need",
    title: "What you need",
    content: (
      <>
        <p>Your <strong>recovery card</strong> (the file <C>qshift-recovery-….txt</C> you downloaded when you created the vault). It has these lines:</p>
        <Table
          head={["Line on the card", "What it is"]}
          rows={[
            [<C>Network:</C>, "Ethereum mainnet or Solana mainnet"],
            [<C>Vault:</C>, "The vault address"],
            [<C>Recovery destination:</C>, "Where the funds will go (fixed)"],
            [<C>Secret:</C>, <><strong>The recovery secret</strong>: <C>0x</C> followed by 64 characters <C>0-9</C> / <C>a-f</C></>],
            [<C>Vault salt:</C>, "Not needed for an exit. Looks like a secret: do not confuse them"],
            [<C>Commitment:</C>, "Not needed for an exit. Looks like a secret: do not confuse them"],
          ]}
        />
        <p>Then choose one of two ways out:</p>
        <Table
          head={["", "Immediate withdrawal", "Timed recovery"]}
          rows={[
            ["Needs", <>Recovery secret <strong>and</strong> the owner wallet (the wallet that created the vault)</>, "Recovery secret only (any wallet can send the transactions)"],
            ["Time", "One transaction, done", <>Two transactions: <strong>request</strong>, wait the vault's delay (e.g. 24 hours), then <strong>execute</strong></>],
            ["Pays to", "Fixed recovery destination", "Fixed recovery destination"],
            ["Use it when", "You still control the owner wallet", "The owner wallet is lost or compromised"],
          ]}
        />
      </>
    ),
  },
  {
    id: "ethereum",
    title: "Ethereum: exit on Etherscan",
    content: (
      <>
        <p>You need a browser wallet (for example MetaMask) on <strong>Ethereum Mainnet</strong> with a little ETH for gas. For immediate withdrawal it must be the <strong>owner</strong> wallet. For timed recovery any wallet works.</p>

        <h3>1. Open your vault and check it</h3>
        <ol>
          <li>Go to <C>{"https://etherscan.io/address/<your vault address>"}</C> (the <C>Vault:</C> line).</li>
          <li>
            Click the <strong>Contract</strong> tab, then <strong>Read Contract</strong>. You will see:
            <ul>
              <li><C>owner</C>: the wallet that may use immediate withdrawal.</li>
              <li><C>recovery</C>: the fixed destination. It must match your card.</li>
              <li><C>recoveryDelay</C>: the waiting time in seconds (3600 = 1 hour, 86400 = 24 hours, 604800 = 7 days, 2592000 = 30 days).</li>
              <li><C>recoveryRequestedAt</C>: <C>0</C> if no recovery has started; otherwise the start time (a Unix timestamp in seconds).</li>
              <li><C>closed</C>: <C>false</C> while the vault is open; <C>true</C> once it has been emptied.</li>
            </ul>
          </li>
          <li>The <strong>ETH balance</strong> is at the top of the address page. ERC-20 tokens held by the vault are in the <strong>Token Holdings</strong> drop-down. Click each token to see its <strong>contract address</strong> (you need these addresses to take tokens out).</li>
        </ol>
        <p>If the Contract tab shows only bytecode and a "Verify and Publish" link, with no <strong>Write Contract</strong> tab, see <a href="#no-write-tab">No Write Contract tab</a> below.</p>

        <h3>2. Connect your wallet</h3>
        <ol>
          <li>On the <strong>Contract</strong> tab click <strong>Write Contract</strong>.</li>
          <li>Click <strong>Connect to Web3</strong>, choose your wallet and approve. Make sure the wallet is on <strong>Ethereum Mainnet</strong>.</li>
        </ol>
        <p>The vault has these write functions (ignore <C>setCommitment</C>: only the factory can use it):</p>
        <Table
          head={["Function", "Arguments", "Who can call it"]}
          rows={[
            [<C>withdraw</C>, <><C>secret (bytes32)</C>, <C>tokens (address[])</C></>, <>Only the <C>owner</C> wallet</>],
            [<C>requestRecovery</C>, <C>secret (bytes32)</C>, "Any wallet"],
            [<C>executeRecovery</C>, <><C>secret (bytes32)</C>, <C>tokens (address[])</C></>, "Any wallet, after the delay"],
            [<C>sweepAfterClose</C>, <C>token (address)</C>, "Any wallet, only after the vault is closed"],
          ]}
        />
        <p>How to fill the fields:</p>
        <ul>
          <li><strong><C>secret (bytes32)</C></strong>: the <C>Secret:</C> line of your card, exactly as written: <C>0x</C> + 64 hex characters (66 characters in total, no spaces).</li>
          <li>
            <strong><C>tokens (address[])</C></strong>: the ERC-20 token contracts to take out, in square brackets.
            <ul>
              <li>ETH only: type <C>[]</C></li>
              <li>With tokens: <C>[0xTokenAddress1,0xTokenAddress2]</C>. If Etherscan shows an input error, put each address in double quotes: <C>["0xTokenAddress1","0xTokenAddress2"]</C>.</li>
              <li>The vault's whole ETH balance is always included. Tokens are only included if you list them (you can still take forgotten tokens out later with <C>sweepAfterClose</C>).</li>
            </ul>
          </li>
        </ul>

        <h3>3. Option A: immediate withdrawal (owner wallet + secret)</h3>
        <ol>
          <li>Connect the <strong>owner</strong> wallet (the <C>owner</C> value from Read Contract).</li>
          <li>Open <strong><C>withdraw</C></strong>. Fill <C>secret</C> and <C>tokens</C> as above.</li>
          <li>Click <strong>Write</strong>, check the transaction in your wallet and confirm.</li>
          <li>When it succeeds, <C>closed</C> becomes <C>true</C> and the ETH (and listed tokens) are at the recovery destination.</li>
        </ol>

        <h3>4. Option B: timed recovery (secret only, any wallet)</h3>
        <ol>
          <li>Connect any wallet with a little ETH for gas.</li>
          <li>Open <strong><C>requestRecovery</C></strong>. Fill <C>secret</C>. Click <strong>Write</strong> and confirm. This only starts the timer. Note the time of this transaction.</li>
          <li>Wait for the vault's delay (<C>recoveryDelay</C>, e.g. 24 hours) to pass after that time.</li>
          <li>Open <strong><C>executeRecovery</C></strong>. Fill <C>secret</C> and <C>tokens</C>. Click <strong>Write</strong> and confirm. Any wallet can do this step; the funds still go only to the fixed destination.</li>
        </ol>

        <h3>5. Tokens left behind</h3>
        <p>After the vault is closed, anyone can call <strong><C>sweepAfterClose</C></strong> with one token contract address (<C>token (address)</C>, e.g. <C>0xTokenAddress</C>, no brackets) to send that token's whole balance in the vault to the recovery destination. Repeat for each token. (Plain ETH transfers to a closed vault are rejected.)</p>

        <h3 id="no-write-tab" className="scroll-mt-6">No Write Contract tab</h3>
        <p>Etherscan only shows Write Contract for contracts whose source code is verified. Vaults are normally recognised automatically once the operator has verified the contracts (see <a href="#operator">For the operator</a>). If your vault is not, <strong>anyone</strong> can verify it (it is free and does not need the operator); the steps are in that section. Do not use unofficial "recovery" sites as a shortcut.</p>
      </>
    ),
  },
  {
    id: "solana",
    title: "Solana: exit with the script",
    content: (
      <>
        <p>Solana has no "Write Contract" page in block explorers, so the repository includes a small script, <C>scripts/solana-exit.mjs</C>, that talks to the QSHIFT program directly. It runs on your computer; nothing is sent to QSHIFT.</p>
        <p>Prefer <strong>timed recovery</strong>: it only needs the secret and a throwaway "fee payer" wallet with a little SOL (about 0.01 SOL). It does <strong>not</strong> need the owner wallet's private key.</p>
        <p>Note: Solana vaults hold native SOL only. This program version does not recover SPL tokens.</p>

        <h3>1. One-time setup on Windows</h3>
        <ol>
          <li><strong>Install Node.js.</strong> Go to <a href="https://nodejs.org" target="_blank" rel="noreferrer">nodejs.org</a>, download the <strong>LTS</strong> Windows Installer (<C>.msi</C>) and install it with the default options.</li>
          <li><strong>Download the QSHIFT repository.</strong> Open <a href={REPO_URL} target="_blank" rel="noreferrer">{REPO_URL.replace("https://", "")}</a>, click the green <strong>Code</strong> button, then <strong>Download ZIP</strong> (or use the <a href={ZIP_URL}>direct ZIP link</a>). Right-click the ZIP, choose <strong>Extract All</strong>, then open the extracted folders until you see <C>package.json</C>, <C>scripts</C> and <C>docs</C>. If you use Git: <C>{`git clone ${REPO_URL}.git`}</C></li>
          <li><strong>Open a Command Prompt in that folder.</strong> Click the address bar of File Explorer, type <C>cmd</C> and press Enter. A black window opens in the right folder. (Use Command Prompt rather than PowerShell: it does not keep a saved history of what you type.)</li>
          <li>
            <strong>Install the dependencies.</strong> Type the following and press Enter, then wait a few minutes:
            <Cmd>npm ci</Cmd>
            Warnings (for example <C>EBADENGINE</C> or <C>deprecated</C>) are normal. If it fails, try <C>npm ci --omit=dev</C>: the script only needs the main dependencies.
          </li>
        </ol>
        <p>In the commands below, replace:</p>
        <ul>
          <li><C>{"<VAULT>"}</C> with the <C>Vault:</C> line of your card,</li>
          <li><C>{"<SECRET>"}</C> with the <C>Secret:</C> line of your card (<C>0x</C> + 64 characters). If you prefer not to type it on the command line, write a single dash <C>-</C> instead and the script will ask for it,</li>
          <li><C>{"<PROGRAM_ID>"}</C> with the QSHIFT program id (step 2).</li>
        </ul>
        <p>Tip: in Command Prompt, right-click pastes the clipboard.</p>

        <h3>2. Check your vault and find the program id</h3>
        <Cmd>{"node scripts/solana-exit.mjs status <VAULT>"}</Cmd>
        <p>This prints the owner, the fixed recovery destination, the balance, the delay, whether a recovery has been requested (and when it becomes available) and whether the vault is closed. It also prints <strong>Program (account owner)</strong>: the program that controls your vault. Check it against the official QSHIFT program id (shown in the box at the top of this page, and published in the project's README and announcements) and use it as <C>{"<PROGRAM_ID>"}</C> below.</p>

        <h3>3. Timed recovery (recommended)</h3>
        <ol>
          <li>
            <strong>Create a throwaway fee-payer wallet:</strong>
            <Cmd>node scripts/solana-exit.mjs new-payer fee-payer.json</Cmd>
            It prints a <strong>Fee-payer address</strong>. Send about <strong>0.01 SOL</strong> to it from any wallet or exchange. This only pays network fees; the vault's SOL never goes there.
          </li>
          <li>
            <strong>Start the recovery:</strong>
            <Cmd>{"node scripts/solana-exit.mjs request-recovery <VAULT> <SECRET> fee-payer.json --program <PROGRAM_ID>"}</Cmd>
            The script checks that the secret belongs to the vault, simulates the transaction, shows a summary and asks you to type <C>YES</C>. Nothing is sent before that. It then prints when the recovery becomes available.
          </li>
          <li><strong>Wait</strong> for the vault's delay. <C>status</C> shows the exact time.</li>
          <li>
            <strong>Complete the recovery:</strong>
            <Cmd>{"node scripts/solana-exit.mjs execute-recovery <VAULT> <SECRET> fee-payer.json --program <PROGRAM_ID>"}</Cmd>
            Type <C>YES</C>. The vault closes and its whole SOL balance goes to the fixed recovery destination. Check it on <a href="https://solscan.io" target="_blank" rel="noreferrer">solscan.io</a> (the script prints the link).
          </li>
          <li>Delete <C>fee-payer.json</C> when you are done (the few cents left in it stay there).</li>
        </ol>

        <h3>4. Immediate withdrawal with the owner key (only if you must)</h3>
        <p>This needs the <strong>owner wallet's private key</strong> in a file on your computer. That key controls the whole owner wallet, not only the vault.</p>
        <Warning>
          <strong>Anyone who gets this file can empty the owner wallet.</strong> Only do this on a computer you trust, never send the file to anyone, never upload it anywhere, and delete it (and empty the Recycle Bin) right after. If you are not comfortable with this, use timed recovery instead: it never needs a private key.
        </Warning>
        <ol>
          <li>Export the private key from your wallet (in Phantom: Settings → your account → <strong>Show Private Key</strong>; wording differs between wallets). Paste it into a new Notepad file and save it in the repository folder as <C>owner-key.txt</C>. A Solana CLI key file (a JSON array of 64 numbers) also works.</li>
          <li>Make sure the owner wallet has a little SOL (about 0.01) for the fee.</li>
          <li>
            Run:
            <Cmd>{"node scripts/solana-exit.mjs withdraw <VAULT> <SECRET> owner-key.txt --program <PROGRAM_ID>"}</Cmd>
            Type <C>YES</C>. The vault closes and its SOL goes to the fixed recovery destination.
          </li>
          <li><strong>Delete <C>owner-key.txt</C></strong> and empty the Recycle Bin.</li>
        </ol>
        <p>Options for every command: <C>{"--rpc <url>"}</C> uses another Solana RPC (default <C>https://api.mainnet-beta.solana.com</C>). If you see repeated "429 Too Many Requests" messages, add <C>--rpc https://solana-rpc.publicnode.com</C>.</p>
      </>
    ),
  },
  {
    id: "troubleshooting",
    title: "If something goes wrong",
    content: (
      <>
        <p>Nothing is lost when a transaction fails: you only pay the network fee, and you can try again.</p>
        <Table
          head={["Message", "Meaning and fix"]}
          rows={[
            [<><C>InvalidSecret</C>, "secret does not belong to this vault"</>, <>Wrong secret. Use the <C>Secret:</C> line (not <C>Vault salt</C> or <C>Commitment</C>) of the card for <strong>this</strong> vault, complete, with <C>0x</C>.</>],
            [<><C>NotOwner</C>, "key file is for … but the vault owner is …"</>, "Immediate withdrawal needs the owner wallet. Use timed recovery instead."],
            [<C>RecoveryAlreadyRequested</C>, "A recovery is already running. Wait for the delay, then execute it."],
            [<C>RecoveryNotRequested</C>, <>Run <C>requestRecovery</C> / <C>request-recovery</C> first.</>],
            [<C>RecoveryDelayNotElapsed</C>, "The delay has not passed yet. Wait and try again."],
            [<><C>VaultIsClosed</C> / <C>VaultClosed</C>, or "No account exists" on Solana</>, <>The vault was already emptied to the recovery destination. On Ethereum, use <C>sweepAfterClose</C> for any token left behind.</>],
            [<><C>TransferFailed</C> (Ethereum)</>, <>One listed token refused the transfer. Try again without it (e.g. <C>[]</C>), then use <C>sweepAfterClose</C> for the others.</>],
            ['"fee payer … has 0 SOL"', "Send about 0.01 SOL to the fee-payer address."],
          ]}
        />
      </>
    ),
  },
  {
    id: "operator",
    title: "For the operator",
    content: (
      <>
        <p>Users can only use the Etherscan steps if the vault contracts show a <strong>Write Contract</strong> tab, and only use the Solana steps if the repository stays reachable. Before accepting deposits:</p>
        <ol>
          <li>
            <strong>Verify the factory on Etherscan</strong> right after deployment (Verify and Publish on the factory address). Use exactly the compiler settings that produced the deployed bytecode. For the artifact built by <C>npm run compile:evm</C> (<C>scripts/compile-evm.mjs</C>) these are: compiler <strong>v0.8.39+commit.ce47f2c8</strong>, optimization <strong>enabled, 200 runs</strong>, EVM version <strong>shanghai</strong>, via-IR <strong>off</strong>, license MIT, compiler type <strong>Solidity (Standard-Json-Input)</strong> with this input file (compiling only <C>QShiftVaultFactory.sol</C> gives byte-identical output to the compile script):
            <Cmd>{`node -e "const fs=require('fs');fs.writeFileSync('qshift-standard-input.json',JSON.stringify({language:'Solidity',sources:{'QShiftVaultFactory.sol':{content:fs.readFileSync('contracts-evm/QShiftVaultFactory.sol','utf8')}},settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}))"`}</Cmd>
          </li>
          <li>
            <strong>Verify one vault</strong> (for example your own first vault) as contract <C>QShiftVault</C> with the same input. Vaults are full contracts created by the factory with <C>{"new QShiftVault{salt: …}"}</C> (CREATE2), <strong>not</strong> minimal proxies, so there is no "Is this a proxy?" step. If Etherscan does not fill in the constructor arguments, they are <C>abi.encode(owner, recovery, recoveryDelay)</C> of that vault (values from Read Contract):
            <Cmd>{`node --input-type=module -e "import {encodeAbiParameters} from 'viem';console.log(encodeAbiParameters([{type:'address'},{type:'address'},{type:'uint256'}],['0xOWNER','0xRECOVERY',86400n]).slice(2))"`}</Cmd>
            Etherscan then usually shows every other vault as <strong>"Similar Match"</strong> with Read/Write Contract tabs. Open a second vault to confirm. Any vault that is not matched can be verified the same way, by anyone.
          </li>
          <li><strong>Publish the official addresses</strong> (Ethereum factory address and Solana program id) in the README and announcements, so users can check the program id that <C>status</C> prints.</li>
          <li><strong>Keep the GitHub repository public</strong> (or publish a mirror or release ZIP with <C>scripts/solana-exit.mjs</C>, <C>package.json</C>, <C>package-lock.json</C> and this guide). If users cannot download it, they cannot use the Solana steps.</li>
          <li>If the Solana program or the account layout changes, update <C>scripts/solana-exit.mjs</C> (it copies the instruction encoding from <C>src/lib/vaultTransactions.ts</C> and the account layout from <C>programs/qshift-vault/src/lib.rs</C>).</li>
        </ol>
      </>
    ),
  },
];

function OfficialAddresses() {
  const status = trpc.qshift.deploymentStatus.useQuery();
  const rows: [string, string | null | undefined][] = [
    ["Ethereum vault factory", status.data?.ethereumFactoryAddress],
    ["Solana program id (--program)", status.data?.solanaProgramId],
  ];
  return (
    <div className="mt-8 border border-white/10 p-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Official addresses, as configured on this site</p>
      <dl className="mt-3 grid gap-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-white/50">{label}</dt>
            <dd className="mt-1 break-all font-mono text-white">
              {status.isLoading ? "Loading…" : status.isError ? "Could not load (check the README)" : value ?? "Not deployed yet"}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-white/45">Write these down or print this page: you will need the program id if this site is offline.</p>
    </div>
  );
}

export default function ExitGuide() {
  // The router does not restore scroll, so a link from a page footer would land mid-page.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
    const previousTitle = document.title;
    document.title = "Emergency exit · QSHIFT";
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div className="exit-guide home-v2 min-h-dvh bg-[#090909] text-[#fafafa]">
      <style>{printStyles}</style>
      <header className="border-b border-white/10">
        <div className="home-container flex h-[76px] items-center justify-between gap-4">
          <Logo />
          <Link to="/" className="exit-noprint inline-flex min-h-11 items-center gap-2 text-sm text-white/55 transition-colors hover:text-white">
            <ArrowLeft className="size-4" /> Back to site
          </Link>
        </div>
      </header>

      <main className="home-container py-12 md:py-20">
        <article className="mx-auto max-w-3xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">[ EMERGENCY EXIT ]</p>
          <h1 className="mt-4 font-display text-4xl font-medium tracking-[-0.04em] md:text-5xl">Get your funds out without this website.</h1>
          <div className={`mt-6 ${prose}`}>
            <p>QSHIFT vaults are smart contracts (Ethereum) and program accounts (Solana). They do not depend on the QSHIFT website or servers. If this site is down or gone, you can still close your vault yourself, directly on the blockchain, by following this guide.</p>
          </div>

          <div role="note" className="mt-8 border-l-2 border-primary bg-primary/[0.04] px-5 py-4 text-sm leading-relaxed text-white/70">
            <strong className="font-medium text-white">Save this page now.</strong> This guide is also kept in the project's repository as{" "}
            <a href={DOC_URL} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4 hover:text-white">docs/EMERGENCY-EXIT.md</a>{" "}
            in case the site is offline. Print it or save it as a PDF and keep it with your recovery card.
            <div className="exit-noprint mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 cursor-pointer items-center gap-2 bg-primary px-5 text-sm font-medium text-[#111607] transition-colors hover:bg-primary/85">
                <Printer className="size-4" /> Print or save as PDF
              </button>
              <a href={DOC_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 border border-white/15 px-5 text-sm transition-colors hover:border-primary/50">
                Open on GitHub <ExternalLink className="size-4" />
              </a>
            </div>
          </div>

          <Warning>
            <strong>Where the money goes.</strong> Every exit (immediate withdrawal and timed recovery) closes the vault and sends its balance to the vault's <strong>fixed recovery destination</strong>, the address you chose when you created the vault. Nobody can change it: not you, not QSHIFT, not a "support agent". There is no way to send vault funds anywhere else.
          </Warning>

          <OfficialAddresses />

          <nav aria-label="Contents" className="exit-noprint mt-10 border-y border-white/10 py-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Contents</p>
            <ol className="mt-4 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="flex min-h-9 items-center gap-3 text-white/60 transition-colors hover:text-primary">
                    <span className="font-mono text-[11px] text-primary">{String(index + 1).padStart(2, "0")}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="mt-14 scroll-mt-6">
              <h2 id={`${section.id}-title`} className="flex gap-3 font-display text-2xl font-medium tracking-[-0.03em] md:text-3xl">
                <span className="pt-2 font-mono text-xs text-primary md:pt-2.5">{String(index + 1).padStart(2, "0")}</span>
                <span>{section.title}</span>
              </h2>
              <div className={`mt-4 ${prose}`}>{section.content}</div>
            </section>
          ))}
        </article>
      </main>

      <footer className="border-t border-white/10">
        <div className="home-container flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
          <Logo />
          <p className="max-w-xl text-sm leading-relaxed text-white/40">QSHIFT is security software, not insurance. QSHIFT will never message you first or ask for your secret.</p>
        </div>
      </footer>
    </div>
  );
}
