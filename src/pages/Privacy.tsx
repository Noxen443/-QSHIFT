import type { ReactNode } from "react";
import { Link } from "react-router";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { LEGAL_CONTACT_EMAIL, LEGAL_OPERATOR_NAME } from "@/lib/legal";

// DRAFT Privacy Policy. To be reviewed by a lawyer before being relied on.
// Points marked "LEGAL REVIEW" need a specific decision or check.

function Processing({ title, what, why, basis, retention }: { title: string; what: ReactNode; why: ReactNode; basis: ReactNode; retention: ReactNode }) {
  const rows = [
    ["What", what],
    ["Why", why],
    ["Legal basis", basis],
    ["How long", retention],
  ] as const;
  return (
    <div className="mt-6 border border-white/10 bg-white/[0.02]">
      <h3 className="!mt-0 border-b border-white/10 px-4 py-3 md:px-5">{title}</h3>
      <dl className="divide-y divide-white/5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 px-4 py-3 sm:grid-cols-[120px_1fr] sm:gap-4 md:px-5">
            <dt className="pt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const contact = <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "controller",
    title: "Who is responsible",
    content: (
      <>
        <p>
          {LEGAL_OPERATOR_NAME} ("QSHIFT", "we", "us") is the controller of the personal data described in this policy, which applies to the QSHIFT website at quantumshift.fast, the QSHIFT console and the related monitoring and alert features (the "Service").
        </p>
        <p>Contact for any privacy question or request: {contact}.</p>
        {/* LEGAL REVIEW: GDPR Art. 13 requires the controller's identity and contact details (legal name and address). Add them here once confirmed. */}
      </>
    ),
  },
  {
    id: "summary",
    title: "What we do not collect",
    content: (
      <>
        <ul>
          <li>There are no user accounts. The website does not ask for your name. It asks for an email address only if you turn on e-mail alerts.</li>
          <li>We do not use advertising or analytics trackers.</li>
          <li>QSHIFT does not set cookies.</li>
          <li>We never receive or store your private keys, seed phrase or recovery secret.</li>
        </ul>
        <p>
          Your browser&apos;s local storage keeps some technical state on your own device, such as your wallet connection and the transaction hashes of pending QSHIFT burns. This stays on your device unless you submit it as part of an action (for example, confirming a burn). You can delete it at any time in your browser settings.
        </p>
      </>
    ),
  },
  {
    id: "data",
    title: "Data we process, why, and for how long",
    content: (
      <>
        <p>We process only the data needed to provide the features you choose to use:</p>
        <Processing
          title="Vault and monitoring records"
          what={
            <>
              Stored in the QSHIFT database: public wallet addresses, vault addresses, recovery destination addresses, vault settings (recovery delay and a hash commitment of the recovery secret, never the secret itself), transaction hashes of vault creation and QSHIFT burns, monitoring status and alerts.
            </>
          }
          why="To show your vaults in the console, confirm vault creation and monitoring activation, run monitoring and display alerts."
          basis="Performance of the service you request (GDPR Art. 6(1)(b))."
          retention="While the vault is registered with the Service, or until you ask us to delete these records, unless we must keep some of them longer to meet a legal obligation or to establish, exercise or defend legal claims."
        />
        <Processing
          title="Wallet signature challenges"
          what="One-time challenges (a random code linked to a wallet address, the requested action and an expiry time) that you sign in your wallet to prove you control it."
          why="To make sure only the vault owner can change monitoring or alert settings, and to prevent replay of signatures."
          basis="Performance of the service you request (Art. 6(1)(b)) and our legitimate interest in keeping the Service secure (Art. 6(1)(f))."
          retention="Each challenge expires after a few minutes and can be used only once. Expired challenges are deleted automatically about one day after they expire."
        />
        <Processing
          title="E-mail alerts (optional)"
          what="Only if you turn on e-mail alerts: the email address you enter, linked to your wallet address, the date you confirmed it, and random codes used for the confirmation and unsubscribe links. The alert emails themselves contain your vault address and the alert."
          why="To confirm that you own the address and to send monitoring alerts about your vaults to it."
          basis="Performance of the service you request (Art. 6(1)(b))."
          retention="Until you turn e-mail alerts off (with the unsubscribe link in any alert email or on the Monitoring page) or enter a different address. An address that is never confirmed is deleted about one day after the request."
        />
        <Processing
          title="Server logs"
          what="IP address, request path, timestamps, wallet addresses included in requests, and technical error messages from the website."
          why="To operate the Service, keep it secure, prevent abuse and fix errors."
          basis="Our legitimate interest in running a secure and working Service (Art. 6(1)(f))."
          retention="Kept by our hosting provider for a short period, according to its log retention settings."
        />
        {/* LEGAL REVIEW / OWNER: state the actual log retention period of the hosting plan. */}
        <Processing
          title="Emails you send us"
          what="Your email address and the content of your message, if you contact us by email."
          why="To answer your request."
          basis="Our legitimate interest in responding to you (Art. 6(1)(f)), or steps you ask us to take (Art. 6(1)(b))."
          retention="As long as needed to handle your request, and afterwards only where needed to meet a legal obligation or defend legal claims."
        />
        <p>We do not use your data for automated decision-making that has legal or similarly significant effects on you.</p>
      </>
    ),
  },
  {
    id: "blockchain",
    title: "Public blockchain data",
    content: (
      <>
        <p>
          Wallet addresses, vault addresses and transactions on Ethereum, Solana and Elysium are <strong>public by nature</strong>. Anyone can see them, and they can sometimes be linked to a person. Data recorded on a blockchain <strong>cannot be changed or deleted</strong>, by us or anyone else. Deleting our off-chain records does not remove anything from a blockchain.
        </p>
      </>
    ),
  },
  {
    id: "recipients",
    title: "Service providers and other recipients",
    content: (
      <>
        <p>We use the following providers to run the Service. They receive only the data needed for their role.</p>
        <ul>
          <li><strong>Vercel</strong>: website and API hosting. The API runs in Vercel&apos;s EU region (Frankfurt, Germany). Vercel also keeps the server logs.</li>
          <li><strong>TiDB Cloud</strong>: database hosting, on Amazon Web Services in Frankfurt, Germany.</li>
          <li>
            <strong>Blockchain RPC providers</strong> (for example Alchemy, Helius and public Ethereum, Elysium and Solana RPC endpoints): your browser and our server contact them to read blockchain data and send transactions. They see your IP address (or our server&apos;s) and the addresses and transactions being queried.
          </li>
          <li><strong>Resend</strong> (Resend, Inc., United States): only if you turn on e-mail alerts, to deliver the confirmation and alert emails. It receives your email address and the content of those emails.</li>
          <li><strong>Google Fonts</strong>: the website loads a font from Google&apos;s servers, so your browser sends your IP address to Google when it loads the page.</li>
        </ul>
        <p>
          Your wallet (for example MetaMask or Phantom) and your email provider are independent services with their own privacy policies. We may also disclose data where required by law, for example to a court or public authority.
        </p>
        {/* LEGAL REVIEW: confirm the list of processors and that data processing agreements are in place. OWNER: consider self-hosting the Google font to avoid the transfer to Google. */}
      </>
    ),
  },
  {
    id: "transfers",
    title: "International transfers",
    content: (
      <>
        <p>
          Our API and database are hosted in the EU (Frankfurt, Germany). Some providers, or their sub-processors, may still process data outside the European Economic Area (for example in the United States). Where this happens, they rely on their own safeguards recognised under the GDPR, such as an adequacy decision of the European Commission or Standard Contractual Clauses.
        </p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    content: (
      <>
        <p>Under the GDPR you have the right to:</p>
        <ul>
          <li>access the personal data we hold about you;</li>
          <li>have inaccurate data corrected (rectification);</li>
          <li>have your data erased. This applies to our off-chain records only; blockchain data cannot be deleted;</li>
          <li>restrict how we use your data;</li>
          <li>object to processing based on our legitimate interests;</li>
          <li>receive your data in a portable format (portability).</li>
        </ul>
        <p>
          To exercise these rights, email {contact}. Because we have no accounts, we may ask you to prove that you control the wallet concerned, for example by signing a message in your wallet. We will never ask for your private keys, seed phrase or recovery secret. We will answer within the time limits set by the GDPR (normally one month).
        </p>
        <p>
          You also have the right to lodge a complaint with a data protection authority. In Portugal this is the Comissão Nacional de Proteção de Dados (CNPD), <a href="https://www.cnpd.pt" target="_blank" rel="noreferrer">www.cnpd.pt</a>. You can also contact the authority in the EU country where you live or work.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    content: (
      <>
        <p>
          We take reasonable technical and organisational measures to protect the data we hold, and we keep that data to a minimum. No system is completely secure. Keep your device, wallet and recovery secret safe; see also our <Link to="/terms">Terms of Use</Link>.
        </p>
      </>
    ),
  },
  {
    id: "age",
    title: "Age",
    content: (
      <>
        <p>The Service is intended only for people of legal age (at least 18). We do not knowingly process data of children.</p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    content: (
      <>
        <p>We may update this policy when the Service or the law changes. The new version will be published on this page with a new "Last updated" date.</p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <>
        <p>For any question about this policy or your data: {contact}.</p>
      </>
    ),
  },
];

export default function Privacy() {
  return (
    <LegalPage
      eyebrow="Legal · Privacy"
      title="Privacy Policy"
      intro={
        <p>
          QSHIFT is designed to work with as little personal data as possible. This policy explains what we process, why, on what legal basis, for how long, who receives it and what your rights are under the EU General Data Protection Regulation (GDPR).
        </p>
      }
      sections={sections}
    />
  );
}
