#!/usr/bin/env node
// QSHIFT Solana emergency exit: talk to the qshift_vault program directly, without the website.
// Guide: docs/EMERGENCY-EXIT.md. Run `node scripts/solana-exit.mjs help` for usage.
//
// The instruction encoding is copied from src/lib/vaultTransactions.ts (sendSolanaVaultAction)
// and the account layout from programs/qshift-vault/src/lib.rs (struct Vault). Keep them in sync.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import bs58 from "bs58";
import {
  Connection,
  Keypair,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { keccak256 } from "viem";

export const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";
const COMMITMENT_DOMAIN = "QSHIFT_SOLANA_VAULT_V1";
const VAULT_ACCOUNT_SIZE = 154; // Vault::LEN in lib.rs
const MIN_FEE_PAYER_LAMPORTS = 10_000; // one signature costs 5,000 lamports
const LAMPORTS_PER_SOL = 1_000_000_000n;

// Anchor instruction discriminator: first 8 bytes of sha256("global:<instruction name>").
export function anchorDiscriminator(name) {
  return new Uint8Array(createHash("sha256").update(`global:${name}`).digest().subarray(0, 8));
}

// Anchor account discriminator: first 8 bytes of sha256("account:<struct name>").
export function accountDiscriminator(name) {
  return new Uint8Array(createHash("sha256").update(`account:${name}`).digest().subarray(0, 8));
}

export function parseSecret(input) {
  const clean = String(input ?? "").trim().replace(/^0x/i, "");
  if (!/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error("The recovery secret must be 0x followed by 64 hexadecimal characters (the \"Secret:\" line of your recovery card).");
  }
  return Uint8Array.from(Buffer.from(clean, "hex"));
}

export function maskSecret(secret) {
  const hex = Buffer.from(secret).toString("hex");
  return `0x${hex.slice(0, 4)}…${hex.slice(-4)}`;
}

// Same bytes and account metas as sendSolanaVaultAction in src/lib/vaultTransactions.ts.
// action: "withdraw" | "request_recovery" | "execute_recovery"
export function buildVaultInstruction({ action, programId, signer, vault, recovery, secret }) {
  if (!["withdraw", "request_recovery", "execute_recovery"].includes(action)) throw new Error(`Unknown action ${action}`);
  const data = new Uint8Array(40);
  data.set(anchorDiscriminator(action), 0);
  data.set(secret, 8);
  const keys = action === "request_recovery"
    ? [
        { pubkey: signer, isSigner: true, isWritable: true },
        { pubkey: vault, isSigner: false, isWritable: true },
      ]
    : [
        { pubkey: signer, isSigner: true, isWritable: true },
        { pubkey: vault, isSigner: false, isWritable: true },
        { pubkey: recovery, isSigner: false, isWritable: true },
      ];
  return new TransactionInstruction({ programId, keys, data: Buffer.from(data) });
}

// Borsh layout of `struct Vault` after the 8-byte discriminator (offsets match server/services/sync.ts).
export function decodeVault(data) {
  const bytes = Buffer.from(data);
  if (bytes.length < VAULT_ACCOUNT_SIZE) throw new Error(`This account is not a QSHIFT vault (its data is ${bytes.length} bytes; a vault has ${VAULT_ACCOUNT_SIZE}).`);
  if (!bytes.subarray(0, 8).equals(Buffer.from(accountDiscriminator("Vault")))) {
    throw new Error("This account is not a QSHIFT vault (wrong account type).");
  }
  return {
    owner: new PublicKey(bytes.subarray(8, 40)),
    recovery: new PublicKey(bytes.subarray(40, 72)),
    commitment: Uint8Array.from(bytes.subarray(72, 104)),
    recoveryDelay: bytes.readBigUInt64LE(104),
    salt: Uint8Array.from(bytes.subarray(112, 144)),
    recoveryRequestedAt: bytes.readBigInt64LE(144),
    closed: bytes[152] === 1,
    bump: bytes[153],
  };
}

// keccak256("QSHIFT_SOLANA_VAULT_V1" || vault || secret || recovery), as matches_secret in lib.rs.
export function computeCommitment(vault, secret, recovery) {
  const preimage = Buffer.concat([
    Buffer.from(COMMITMENT_DOMAIN, "utf8"),
    vault.toBuffer(),
    Buffer.from(secret),
    recovery.toBuffer(),
  ]);
  return keccak256(preimage, "bytes");
}

export function loadKeypair(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8").trim();
  } catch {
    throw new Error(`Cannot read the key file "${file}". Check the file name and that it is in this folder.`);
  }
  let bytes;
  try {
    // Solana CLI format: a JSON array of 64 numbers. Wallet exports (e.g. Phantom): one base58 string.
    bytes = raw.startsWith("[") ? Uint8Array.from(JSON.parse(raw)) : bs58.decode(raw);
  } catch {
    throw new Error(`"${file}" is not a Solana key file (expected a JSON array of 64 numbers or a base58 private key).`);
  }
  if (bytes.length !== 64) throw new Error(`"${file}" holds ${bytes.length} bytes; a Solana private key has 64.`);
  try {
    return Keypair.fromSecretKey(bytes);
  } catch {
    throw new Error(`"${file}" does not contain a valid Solana private key.`);
  }
}

function formatSol(lamports) {
  const value = BigInt(lamports);
  const whole = value / LAMPORTS_PER_SOL;
  const fraction = (value % LAMPORTS_PER_SOL).toString().padStart(9, "0");
  return `${whole}.${fraction} SOL`;
}

function formatDuration(totalSeconds) {
  let seconds = Math.max(0, Math.round(Number(totalSeconds)));
  const parts = [];
  for (const [unit, size] of [["day", 86_400], ["hour", 3_600], ["minute", 60]]) {
    const count = Math.floor(seconds / size);
    if (count > 0) parts.push(`${count} ${unit}${count === 1 ? "" : "s"}`);
    seconds -= count * size;
  }
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds} second${seconds === 1 ? "" : "s"}`);
  return parts.join(" ");
}

function formatTime(unixSeconds) {
  return new Date(Number(unixSeconds) * 1000).toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

function parsePublicKey(value, label) {
  try {
    return new PublicKey(String(value ?? "").trim());
  } catch {
    throw new Error(`${label} "${value ?? ""}" is not a valid Solana address.`);
  }
}

function parseArgs(argv) {
  const positional = [];
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg.startsWith("--")) {
      const equals = arg.indexOf("=");
      const name = equals === -1 ? arg.slice(2) : arg.slice(2, equals);
      const inline = equals === -1 ? undefined : arg.slice(equals + 1);
      if (!["program", "rpc"].includes(name)) throw new Error(`Unknown option --${name}`);
      const value = inline ?? argv[++index];
      if (!value) throw new Error(`--${name} needs a value`);
      options[name] = value;
    } else positional.push(arg);
  }
  return { positional, options };
}

const USAGE = `QSHIFT Solana emergency exit (no website needed). Guide: docs/EMERGENCY-EXIT.md

Usage:
  node scripts/solana-exit.mjs status <vault> [--program <id>]
  node scripts/solana-exit.mjs new-payer <new-key-file.json>
  node scripts/solana-exit.mjs request-recovery <vault> <secret> <fee-payer-key.json> --program <id>
  node scripts/solana-exit.mjs execute-recovery <vault> <secret> <fee-payer-key.json> --program <id>
  node scripts/solana-exit.mjs withdraw <vault> <secret> <owner-key.json> --program <id>

  <secret>   the "Secret:" line of your recovery card (0x + 64 hex characters),
             or a single dash (-) to be asked for it instead of typing it on the command line.
  --program  the QSHIFT vault program id (status prints the program that owns your vault).
  --rpc      Solana RPC URL (default ${DEFAULT_RPC}).

Every exit sends the vault's whole SOL balance to the vault's fixed recovery destination.
Nothing is sent before you type YES.`;

function createConnection(rpc) {
  return new Connection(rpc, {
    commitment: "confirmed",
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(30_000) }),
  });
}

// One line reader for the whole run, so piped input is not lost between questions.
// Resolves null when the input ends (treated as "cancel").
let lineReader = null;
function ask(question) {
  if (!lineReader) {
    const lines = [];
    const waiting = [];
    const rl = readline.createInterface({ input: process.stdin, terminal: false });
    lineReader = { rl, lines, waiting, closed: false };
    rl.on("line", (line) => (waiting.length ? waiting.shift()(line) : lines.push(line)));
    rl.on("close", () => {
      lineReader.closed = true;
      for (const resolve of waiting.splice(0)) resolve(null);
    });
  }
  process.stdout.write(question);
  const { lines, waiting, closed } = lineReader;
  const line = lines.length ? Promise.resolve(lines.shift()) : closed ? Promise.resolve(null) : new Promise((resolve) => waiting.push(resolve));
  return line.then((value) => (value === null ? null : value.trim()));
}

async function chainTime(connection) {
  try {
    const time = await connection.getBlockTime(await connection.getSlot("confirmed"));
    if (time) return time;
  } catch {
    // fall back to the local clock
  }
  return Math.floor(Date.now() / 1000);
}

// Reads and checks the vault account. Throws a readable error for every "not a vault" case.
async function readVault(connection, vault, expectedProgram) {
  const account = await connection.getAccountInfo(vault, "confirmed");
  if (!account) {
    throw new Error(
      `No account exists at ${vault.toBase58()}.\n` +
      "Either the address is wrong (check the \"Vault:\" line of your recovery card) or the vault was already\n" +
      "closed: a closed Solana vault is deleted and its SOL was sent to the recovery destination.",
    );
  }
  if (expectedProgram && !account.owner.equals(expectedProgram)) {
    throw new Error(
      `This account belongs to program ${account.owner.toBase58()}, not to --program ${expectedProgram.toBase58()}.\n` +
      "Check the vault address and the program id before going further.",
    );
  }
  if (account.data.length === 0) {
    throw new Error(`${vault.toBase58()} is a plain wallet account, not a vault. Use the "Vault:" line of your recovery card.`);
  }
  return { account, vault: decodeVault(account.data) };
}

function printVault(address, account, vault, now) {
  const availableAt = vault.recoveryRequestedAt > 0n ? vault.recoveryRequestedAt + vault.recoveryDelay : null;
  const rows = [
    ["Vault", address.toBase58()],
    ["Program (account owner)", account.owner.toBase58()],
    ["Owner wallet", vault.owner.toBase58()],
    ["Recovery destination", `${vault.recovery.toBase58()}  (fixed; every exit pays here)`],
    ["Balance", `${formatSol(account.lamports)}  (${account.lamports} lamports, all of it goes to the destination)`],
    ["Recovery delay", `${vault.recoveryDelay} seconds (${formatDuration(vault.recoveryDelay)})`],
    ["Recovery requested at", vault.recoveryRequestedAt > 0n ? formatTime(vault.recoveryRequestedAt) : "not requested"],
  ];
  if (availableAt !== null) {
    const wait = Number(availableAt) - now;
    rows.push(["Recovery available at", `${formatTime(availableAt)}${wait > 0 ? `  (in ${formatDuration(wait)})` : "  (now)"}`]);
  }
  rows.push(["Closed", vault.closed ? "yes" : "no"]);
  const width = Math.max(...rows.map(([label]) => label.length));
  for (const [label, value] of rows) console.log(`  ${label.padEnd(width)}  ${value}`);
}

async function statusCommand(connection, vaultAddress, program) {
  const { account, vault } = await readVault(connection, vaultAddress, program);
  const now = await chainTime(connection);
  console.log("QSHIFT Solana vault status");
  printVault(vaultAddress, account, vault, now);
  if (!program) console.log(`\nUse --program ${account.owner.toBase58()} for the other commands (after checking it is the official QSHIFT program).`);
  console.log("");
  if (vault.closed) console.log("This vault is closed. Nothing left to do.");
  else if (vault.recoveryRequestedAt === 0n) console.log("Next step: request-recovery (any wallet with a little SOL) or withdraw (owner key).");
  else if (Number(vault.recoveryRequestedAt + vault.recoveryDelay) > now) console.log("Recovery is running. Run execute-recovery once the time above has passed.");
  else console.log("Recovery delay has passed. Next step: execute-recovery.");
}

function newPayerCommand(file) {
  if (!file) throw new Error("Give a file name for the new key, e.g. fee-payer.json");
  if (fs.existsSync(file)) throw new Error(`"${file}" already exists. Pick another name so no key is overwritten.`);
  const keypair = Keypair.generate();
  fs.writeFileSync(file, JSON.stringify(Array.from(keypair.secretKey)), { flag: "wx", mode: 0o600 });
  console.log(`Created ${path.resolve(file)}`);
  console.log(`Fee-payer address: ${keypair.publicKey.toBase58()}`);
  console.log("\nSend about 0.01 SOL to that address (from an exchange or any wallet). It only pays network fees;");
  console.log("the vault's SOL never goes to it. Delete the file when you are done, or keep it to execute recovery later.");
}

async function vaultActionCommand(connection, action, rest, program) {
  const [vaultArg, secretArg, keyFile] = rest;
  if (!vaultArg || !secretArg || !keyFile) throw new Error(`Missing arguments.\n\n${USAGE}`);
  if (!program) throw new Error("--program <id> is required. Run `status <vault>` first: it prints the program that owns the vault.");
  const vaultAddress = parsePublicKey(vaultArg, "Vault address");
  const secretInput = secretArg === "-" ? await ask("Paste the recovery secret (0x + 64 hex) and press Enter: ") : secretArg;
  if (secretInput === null) throw new Error("No secret was entered.");
  const secret = parseSecret(secretInput);
  const signer = loadKeypair(keyFile);

  const { account, vault } = await readVault(connection, vaultAddress, program);
  if (vault.closed) throw new Error("This vault is already closed. Nothing left to do.");

  // Check the secret locally first: a wrong secret would only waste fees.
  if (!Buffer.from(computeCommitment(vaultAddress, secret, vault.recovery)).equals(Buffer.from(vault.commitment))) {
    if (Buffer.from(secret).equals(Buffer.from(vault.salt))) throw new Error("You entered the \"Vault salt\" line. Use the \"Secret:\" line of the recovery card.");
    if (Buffer.from(secret).equals(Buffer.from(vault.commitment))) throw new Error("You entered the \"Commitment\" line. Use the \"Secret:\" line of the recovery card.");
    throw new Error("This secret does not belong to this vault. Check you copied the \"Secret:\" line of the recovery card for this vault, completely.");
  }

  const now = await chainTime(connection);
  const availableAt = vault.recoveryRequestedAt + vault.recoveryDelay;
  if (action === "request_recovery" && vault.recoveryRequestedAt !== 0n) {
    throw new Error(`Recovery was already requested at ${formatTime(vault.recoveryRequestedAt)}. Run execute-recovery after ${formatTime(availableAt)}.`);
  }
  if (action === "execute_recovery") {
    if (vault.recoveryRequestedAt === 0n) throw new Error("Recovery has not been requested yet. Run request-recovery first.");
    if (Number(availableAt) > now) {
      throw new Error(`The recovery delay has not passed. Try again after ${formatTime(availableAt)} (in ${formatDuration(Number(availableAt) - now)}).`);
    }
  }
  if (action === "withdraw" && !signer.publicKey.equals(vault.owner)) {
    throw new Error(
      `This key file is for ${signer.publicKey.toBase58()}, but the vault owner is ${vault.owner.toBase58()}.\n` +
      "Immediate withdrawal needs the owner key. Without it, use request-recovery / execute-recovery.",
    );
  }

  const payerBalance = await connection.getBalance(signer.publicKey, "confirmed");
  if (payerBalance < MIN_FEE_PAYER_LAMPORTS) {
    throw new Error(`The fee payer ${signer.publicKey.toBase58()} has ${formatSol(payerBalance)}. Send it about 0.01 SOL first.`);
  }

  const instruction = buildVaultInstruction({ action, programId: program, signer: signer.publicKey, vault: vaultAddress, recovery: vault.recovery, secret });
  const build = (recentBlockhash) => {
    const message = new TransactionMessage({ payerKey: signer.publicKey, recentBlockhash, instructions: [instruction] }).compileToLegacyMessage();
    const transaction = new VersionedTransaction(message);
    transaction.sign([signer]);
    return transaction;
  };

  console.log("Simulating the transaction…");
  const simulation = await connection.simulateTransaction(build((await connection.getLatestBlockhash("confirmed")).blockhash), { sigVerify: true, commitment: "confirmed" });
  if (simulation.value.err) {
    console.error(`\nSimulation failed: ${JSON.stringify(simulation.value.err)}`);
    for (const line of simulation.value.logs ?? []) console.error(`  ${line}`);
    throw new Error("Nothing was sent. Read the program log above (look for \"Error Message\").");
  }

  const label = { request_recovery: "START TIMED RECOVERY", execute_recovery: "COMPLETE TIMED RECOVERY", withdraw: "WITHDRAW NOW (owner)" }[action];
  console.log(`\n=== ${label} ===`);
  printVault(vaultAddress, account, vault, now);
  console.log(`  Secret                   ${maskSecret(secret)} (matches this vault)`);
  console.log(`  Signer / fee payer       ${signer.publicKey.toBase58()} (${formatSol(payerBalance)})`);
  console.log(`  RPC                      ${connection.rpcEndpoint}`);
  console.log("  Simulation               OK");
  if (action === "request_recovery") {
    console.log(`\nThis starts the ${formatDuration(vault.recoveryDelay)} timer. Nothing moves yet; after it, run execute-recovery.`);
    console.log("Your secret becomes visible on the blockchain. That is expected: it can only send funds to the fixed destination.");
  } else {
    console.log(`\nThis closes the vault and sends ${formatSol(account.lamports)} to ${vault.recovery.toBase58()}. It cannot be undone.`);
  }
  if ((await ask("\nType YES to send, anything else to cancel: ")) !== "YES") {
    console.log("Cancelled. Nothing was sent.");
    return;
  }

  const latest = await connection.getLatestBlockhash("confirmed");
  const transaction = build(latest.blockhash);
  const signature = await connection.sendRawTransaction(transaction.serialize(), { preflightCommitment: "confirmed", maxRetries: 5 });
  console.log(`Sent: ${signature}\nhttps://solscan.io/tx/${signature}\nWaiting for confirmation…`);
  let result;
  try {
    result = await connection.confirmTransaction({ signature, blockhash: latest.blockhash, lastValidBlockHeight: latest.lastValidBlockHeight }, "confirmed");
  } catch (error) {
    throw new Error(`Could not confirm the transaction (${error instanceof Error ? error.message : error}).\nOpen the Solscan link above and run status before trying again.`);
  }
  if (result.value.err) throw new Error(`The transaction failed on-chain: ${JSON.stringify(result.value.err)}. See the Solscan link above.`);
  if (action === "request_recovery") {
    let requestedAt = BigInt(now);
    try {
      requestedAt = (await readVault(connection, vaultAddress, program)).vault.recoveryRequestedAt || requestedAt;
    } catch {
      // keep the estimate
    }
    console.log(`\nConfirmed. Recovery opens at ${formatTime(requestedAt + vault.recoveryDelay)}.`);
    console.log("Then run the same command with execute-recovery instead of request-recovery.");
  } else {
    console.log(`\nConfirmed. The vault is closed and its SOL was sent to ${vault.recovery.toBase58()}.`);
  }
}

export async function main(argv = process.argv.slice(2)) {
  const { positional, options } = parseArgs(argv);
  const [command, ...rest] = positional;
  if (!command || options.help || command === "help") {
    console.log(USAGE);
    return;
  }
  if (command === "new-payer") return newPayerCommand(rest[0]);
  const program = options.program ? parsePublicKey(options.program, "Program id") : null;
  const connection = createConnection(options.rpc ?? DEFAULT_RPC);
  if (command === "status") {
    if (!rest[0]) throw new Error(`Missing the vault address.\n\n${USAGE}`);
    return statusCommand(connection, parsePublicKey(rest[0], "Vault address"), program);
  }
  const action = { "request-recovery": "request_recovery", "execute-recovery": "execute_recovery", withdraw: "withdraw" }[command];
  if (!action) throw new Error(`Unknown command "${command}".\n\n${USAGE}`);
  try {
    return await vaultActionCommand(connection, action, rest, program);
  } finally {
    lineReader?.rl.close();
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]).toLowerCase() : "";
if (import.meta.main ?? invokedPath === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch((error) => {
    console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
    const logs = error?.logs ?? error?.transactionLogs;
    if (Array.isArray(logs)) for (const line of logs) console.error(`  ${line}`);
    process.exitCode = 1;
  });
}
