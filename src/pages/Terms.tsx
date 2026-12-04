import { Link } from "react-router";
import { LegalPage, type LegalSection } from "@/components/LegalPage";
import { LEGAL_CONTACT_EMAIL, LEGAL_GOVERNING_LAW, LEGAL_OPERATOR_NAME, SECURITY_CONTACT_EMAIL, SUPPORT_CONTACT_EMAIL } from "@/lib/legal";

// DRAFT Terms of Use. To be reviewed by a lawyer before being relied on.
// Points marked "LEGAL REVIEW" need a specific decision or check.

const sections: LegalSection[] = [
  {
    id: "about",
    title: "About these Terms",
    content: (
      <>
        <p>
          These Terms of Use ("Terms") apply to your use of the QSHIFT website at quantumshift.fast, the QSHIFT console and the related monitoring and alert features (together, the "Service"). The Service is operated by {LEGAL_OPERATOR_NAME} ("QSHIFT", "we", "us").
        </p>
        <p>
          By using the Service you agree to these Terms. If you do not agree, do not use the Service. Our <Link to="/privacy">Privacy Policy</Link> explains how we handle personal data.
        </p>
      </>
    ),
  },
  {
    id: "beta",
    title: "Beta software, not audited",
    content: (
      <>
        <p>
          <strong>The Service is in beta.</strong> The QSHIFT smart contracts on Ethereum and the QSHIFT program on Solana <strong>have not been independently audited</strong>. They, and the website, may contain errors or vulnerabilities that could lead to the permanent loss of any assets you deposit.
        </p>
        <p>
          <strong>Only use amounts you can afford to lose completely.</strong>
        </p>
      </>
    ),
  },
  {
    id: "non-custodial",
    title: "What QSHIFT is, and what it is not",
    content: (
      <>
        <p>
          QSHIFT provides software only. It is <strong>non-custodial</strong>: QSHIFT never holds your funds, your private keys, your seed phrase or your recovery secret, and cannot move, freeze or recover assets on your behalf.
        </p>
        <ul>
          <li>On Ethereum mainnet, vaults are smart contracts. A factory contract deploys one vault per user.</li>
          <li>On Solana mainnet, vaults are handled by a QSHIFT program.</li>
          <li>You sign every transaction yourself, in your own wallet (for example MetaMask or Phantom). QSHIFT cannot sign transactions for you.</li>
        </ul>
        <p>
          QSHIFT is not a bank, exchange, broker or custodian, and does not provide insurance or financial, investment, tax or legal advice (see <a href="#no-advice">Not insurance, not advice</a>).
        </p>
      </>
    ),
  },
  {
    id: "vaults",
    title: "How vaults work",
    content: (
      <>
        <p>Each vault has two factors, both set when you create it:</p>
        <ul>
          <li><strong>Owner wallet</strong>: the wallet that owns the vault.</li>
          <li><strong>Recovery secret</strong>: generated when the vault is created and shown to you only once. QSHIFT never stores it; only a hash commitment of it is recorded.</li>
        </ul>
        <p>The vault rules are enforced by the smart contract or program, not by QSHIFT:</p>
        <ul>
          <li><strong>Every payout goes to the fixed recovery destination</strong> you set at creation. Neither QSHIFT nor anyone else can send the vault&apos;s assets anywhere else.</li>
          <li><strong>Immediate withdrawal</strong> requires both the owner wallet and the recovery secret.</li>
          <li>
            <strong>Timed recovery</strong> can be requested by anyone who has the recovery secret and completed after the recovery delay you chose at creation.
          </li>
        </ul>
        <p>
          <strong>If the recovery secret is lost, the assets in the vault may stay locked forever.</strong> QSHIFT cannot recover them, reset the secret or override the vault rules. If someone else obtains your recovery secret, they can start a timed recovery, and with your owner wallet as well they can close the vault immediately; in both cases the assets still go only to the fixed recovery destination. If you lose control of that destination address, assets paid to it may be lost.
        </p>
        <p>
          <strong>Blockchain transactions are irreversible.</strong> QSHIFT cannot cancel, reverse or refund a transaction once it has been signed and sent.
        </p>
      </>
    ),
  },
  {
    id: "responsibilities",
    title: "Your responsibilities",
    content: (
      <>
        <p>You are solely responsible for:</p>
        <ul>
          <li>keeping your wallet, private keys, seed phrase and recovery secret safe, and keeping the recovery secret offline and separate from the owner wallet;</li>
          <li>checking every transaction in your wallet before you sign it, including the network, addresses and amounts;</li>
          <li>choosing a recovery destination you control and a recovery delay that suit you, knowing that both are set when you create the vault;</li>
          <li>paying all network fees (gas and transaction fees). Network fees are not refundable, even if a transaction fails.</li>
        </ul>
        <p>QSHIFT will never ask you for your seed phrase, private keys or recovery secret. Anyone who does is not acting for QSHIFT.</p>
      </>
    ),
  },
  {
    id: "risks",
    title: "Risks you accept",
    content: (
      <>
        <p>Using blockchains and crypto-assets involves significant risks, including:</p>
        <ul>
          <li>errors or vulnerabilities in the QSHIFT contracts, program or website, or in third-party software;</li>
          <li>problems with your wallet software or device, phishing, malware or theft of your keys or recovery secret;</li>
          <li>network congestion, outages, forks, protocol changes or high fees on Ethereum, Solana or Elysium;</li>
          <li>outages or incorrect data from RPC providers (the services that connect the website and our server to the blockchains);</li>
          <li>changes in law or regulation affecting crypto-assets or the Service;</li>
          <li>changes in the price of crypto-assets.</li>
        </ul>
        <p>Wallets, blockchains, RPC providers and email providers are third-party services that QSHIFT does not control. Their own terms apply to your use of them.</p>
      </>
    ),
  },
  {
    id: "monitoring",
    title: "Monitoring and alerts",
    content: (
      <>
        <p>Monitoring is optional and provided on a best-effort basis.</p>
        <ul>
          <li>Checks run on a schedule from the QSHIFT server, and while the monitoring page is open in your browser.</li>
          <li>Alerts are shown on the website and, if you turn on e-mail alerts and confirm your address, also sent by email.</li>
          <li>Checks and alerts can be delayed, incomplete, wrong or missed entirely, for example because of server, RPC provider or email delivery problems, or because an alert email lands in a spam folder.</li>
          <li>Monitoring only observes and reports. It cannot stop, block or reverse any transaction.</li>
        </ul>
        <p>Monitoring is not a guarantee that any event will be detected or reported in time, and you should not rely on it as your only safeguard.</p>
      </>
    ),
  },
  {
    id: "no-advice",
    title: "Not insurance, not advice",
    content: (
      <>
        <p>
          QSHIFT is security software, not insurance. It does not cover or compensate any loss. Nothing in the Service, including scores, status indicators, reports or alerts, is financial, investment, tax or legal advice, or a recommendation to buy, sell or hold any crypto-asset. Make your own decisions and seek independent advice where needed.
        </p>
      </>
    ),
  },
  {
    id: "token",
    title: "The QSHIFT token",
    content: (
      <>
        <p>
          QSHIFT is an ERC-20 token on Elysium (Kinetiq&apos;s network). <strong>Its only function in the Service is to be burned</strong>: burning 1 QSHIFT activates monitoring for one vault.
        </p>
        <ul>
          <li>Burns are irreversible and non-refundable, including if you later disable monitoring, empty the vault, or the Service changes or ends.</li>
          <li>Reactivating monitoring later requires a new burn.</li>
          <li><strong>Withdrawals and recovery never require QSHIFT.</strong> You do not need to buy, hold or burn QSHIFT to access your vault.</li>
        </ul>
        <p>
          QSHIFT makes no promise that the token has or will have any value, return, liquidity or listing on any exchange. The token is not an investment, gives no ownership, profit, voting or other rights in QSHIFT or any other entity, and should not be acquired in the expectation of profit. You are responsible for any taxes related to the token.
        </p>
        {/* LEGAL REVIEW: check whether any MiCA (EU Regulation 2023/1114) obligations apply to the token and its marketing. */}
      </>
    ),
  },
  {
    id: "eligibility",
    title: "Eligibility and lawful use",
    content: (
      <>
        <ul>
          <li>You must be of legal age (at least 18, or the age of majority where you live if higher) and able to enter into a binding agreement.</li>
          <li>You are responsible for complying with the laws that apply to you, including sanctions, tax and crypto-asset rules.</li>
          <li>You must not use the Service where its use is prohibited, if you are subject to sanctions, or on behalf of anyone who is.</li>
          <li>You must not use the Service for unlawful purposes, such as money laundering, terrorist financing or sanctions evasion, or try to attack, overload or interfere with the Service or other users.</li>
        </ul>
      </>
    ),
  },
  {
    id: "availability",
    title: "Availability and changes to the Service",
    content: (
      <>
        <p>
          We may change, suspend or stop all or part of the website, console or monitoring at any time, including for security, legal or technical reasons, and may restrict access where required by law. We do not guarantee that the Service will be available, uninterrupted or error-free.
        </p>
        <p>
          Vaults exist on the blockchain, not on our servers. If the website is unavailable, see the <Link to="/exit">Emergency exit</Link> guide for information about accessing a vault without it.
        </p>
      </>
    ),
  },
  {
    id: "warranties",
    title: "No warranties",
    content: (
      <>
        <p>
          To the extent permitted by applicable law, the Service, the contracts, the program and the token are provided <strong>"as is" and "as available"</strong>, without warranties of any kind, express or implied, including any warranty of fitness for a particular purpose, security, accuracy or availability.
        </p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Limitation of liability",
    content: (
      <>
        <p>
          To the extent permitted by applicable law, QSHIFT is not liable for any loss or damage arising from or related to your use of the Service, including loss of crypto-assets, lost or exposed keys or recovery secrets, transactions you sign, errors in the contracts, program or website, failed, delayed or missed monitoring or alerts, actions of third parties, or blockchain, wallet or RPC provider problems, nor for any indirect or consequential loss or loss of profits.
        </p>
        <p>
          <strong>Nothing in these Terms excludes or limits any liability that cannot be excluded or limited under applicable law</strong>, including liability for intentional misconduct or gross negligence, liability for death or personal injury, or your mandatory rights as a consumer under the law of the European Union, Portugal or the country where you live.
        </p>
        {/* LEGAL REVIEW: confirm this clause under Portuguese law (e.g. Decree-Law 446/85 on general contract terms) and decide whether a liability cap is appropriate. */}
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to these Terms",
    content: (
      <>
        <p>
          We may update these Terms, for example when the Service or the law changes. The new version will be published on this page with a new "Last updated" date. If you keep using the Service after an update, the updated Terms apply. If you do not agree with them, stop using the Service.
        </p>
      </>
    ),
  },
  {
    id: "law",
    title: "Governing law and disputes",
    content: (
      <>
        <p>
          These Terms are governed by the laws of {LEGAL_GOVERNING_LAW}. If you are a consumer, this does not take away the protection of mandatory rules of the country where you habitually live, and you may also bring proceedings in the courts of that country.
        </p>
        <p>
          If any part of these Terms is found invalid or unenforceable, the rest remains in effect.
        </p>
        {/* LEGAL REVIEW: add court jurisdiction and the consumer alternative dispute resolution (ADR) information required under Portuguese law (Law 144/2015), if applicable. */}
      </>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    content: (
      <>
        <p>
          Questions about these Terms: <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
        </p>
        <p>
          Help with using the console: <a href={`mailto:${SUPPORT_CONTACT_EMAIL}`}>{SUPPORT_CONTACT_EMAIL}</a>. Support will never ask for your recovery secret, seed phrase or private key.
        </p>
        <p>
          To report a security issue: <a href={`mailto:${SECURITY_CONTACT_EMAIL}`}>{SECURITY_CONTACT_EMAIL}</a>.
        </p>
      </>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPage
      eyebrow="Legal · Terms"
      title="Terms of Use"
      intro={
        <p>
          Please read these Terms carefully. QSHIFT is beta, non-custodial software: you keep control of your assets and keys, and you carry the risks described below.
        </p>
      }
      sections={sections}
    />
  );
}
