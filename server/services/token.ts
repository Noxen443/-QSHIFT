import { PublicKey } from "@solana/web3.js";
import { MONITORING_BURN_QSHIFT } from "../../contracts/qshift.js";
import { deploymentStatus } from "./config.js";
import { withSolanaConnection } from "./solana.js";

const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022_PROGRAM_ID = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const BURN_DISCRIMINATOR = 8;
const BURN_CHECKED_DISCRIMINATOR = 15;

export async function readQshiftMint() {
  const status = deploymentStatus();
  if (!status.qshiftMint) return { configured: false, supply: null as string | null, decimals: null as number | null };
  return withSolanaConnection(async connection => {
    const { getMint } = await import("@solana/spl-token");
    const mint = new PublicKey(status.qshiftMint!);
    const info = await connection.getAccountInfo(mint);
    if (!info) throw new Error("Configured QSHIFT mint account was not found");
    const programId = info.owner.equals(TOKEN_2022_PROGRAM_ID) ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
    const data = await getMint(connection, mint, "confirmed", programId);
    return { configured: true, supply: data.supply.toString(), decimals: data.decimals };
  });
}

export async function verifyQshiftBurn(input: { signature: string; vaultId: number; expectedAmount: string }) {
  const status = deploymentStatus();
  if (!status.qshiftMint) throw new Error("QSHIFT mint is not configured");
  const expectedAmount = BigInt(input.expectedAmount);
  const minimumAmount = BigInt(MONITORING_BURN_QSHIFT);
  if (expectedAmount < minimumAmount) throw new Error("Burn amount is below the monitoring activation minimum");
  return withSolanaConnection(async connection => {
    const tx = await connection.getTransaction(input.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    if (!tx || tx.meta?.err) throw new Error("Burn transaction was not confirmed successfully");
    const keys = tx.transaction.message.getAccountKeys({ accountKeysFromLookups: tx.meta?.loadedAddresses });
    const allKeys = keys.staticAccountKeys.concat(keys.accountKeysFromLookups?.writable ?? [], keys.accountKeysFromLookups?.readonly ?? []);
    const mint = new PublicKey(status.qshiftMint!);
    const owner = tx.transaction.message.staticAccountKeys[0];
    if (!owner) throw new Error("Burn transaction has no fee payer");
    const amounts = extractQshiftBurnAmounts({
      instructions: tx.transaction.message.compiledInstructions,
      innerInstructions: tx.meta?.innerInstructions ?? [],
      accountKeys: allKeys.map(key => key.toBase58()),
      mint: mint.toBase58(),
      owner: owner.toBase58(),
      preTokenBalances: tx.meta?.preTokenBalances ?? [],
      postTokenBalances: tx.meta?.postTokenBalances ?? [],
    });
    const total = amounts.reduce((sum, amount) => sum + amount, 0n);
    if (total !== expectedAmount) throw new Error("Burn amount does not match the declared QSHIFT amount");
    // The activation record itself is made unique by qshiftRouter's serializable transaction
    // and the burnSignature unique index; this service only verifies the chain facts.
    void input.vaultId;
    return { owner: owner.toBase58(), amount: total.toString() };
  });
}

/** Parse only Token / Token-2022 burn instructions owned by the expected mint and wallet. */
export function extractQshiftBurnAmounts(input: {
  instructions: Array<{ programIdIndex: number; accountKeyIndexes: number[]; data: Uint8Array }>;
  innerInstructions: Array<{ index: number; instructions: Array<{ programIdIndex: number; accounts: number[]; data: string }> }>;
  accountKeys: string[];
  mint: string;
  owner: string;
  preTokenBalances: Array<{ accountIndex: number; mint: string; owner?: string | null; uiTokenAmount: { amount: string; decimals: number } }>;
  postTokenBalances: Array<{ accountIndex: number; mint: string; owner?: string | null; uiTokenAmount: { amount: string; decimals: number } }>;
}) {
  const amounts: bigint[] = [];
  const preByIndex = new Map(input.preTokenBalances.map(balance => [balance.accountIndex, balance]));
  const postByIndex = new Map(input.postTokenBalances.map(balance => [balance.accountIndex, balance]));
  const burn = (programIdIndex: number, accountIndexes: number[], rawData: Uint8Array) => {
    const program = input.accountKeys[programIdIndex];
    if (program !== TOKEN_PROGRAM_ID.toBase58() && program !== TOKEN_2022_PROGRAM_ID.toBase58()) return;
    const data = Buffer.from(rawData);
    const kind = data[0];
    if ((kind !== BURN_DISCRIMINATOR && kind !== BURN_CHECKED_DISCRIMINATOR) || data.length < 9) return;
    const accountIndex = accountIndexes[0];
    const mintIndex = accountIndexes[1];
    const authorityIndex = accountIndexes[2];
    if (accountIndex === undefined || mintIndex === undefined || authorityIndex === undefined) return;
    if (input.accountKeys[mintIndex] !== input.mint || input.accountKeys[authorityIndex] !== input.owner) return;
    const pre = preByIndex.get(accountIndex);
    if (!pre || pre.mint !== input.mint || pre.owner !== input.owner) return;
    const amount = data.readBigUInt64LE(1);
    const post = postByIndex.get(accountIndex);
    const before = BigInt(pre.uiTokenAmount.amount);
    const after = post ? BigInt(post.uiTokenAmount.amount) : 0n;
    if (post && (post.mint !== input.mint || post.owner !== input.owner)) return;
    if (before - after !== amount) return;
    if (kind === BURN_CHECKED_DISCRIMINATOR && data.length >= 10 && data[9] !== pre.uiTokenAmount.decimals) return;
    amounts.push(amount);
  };
  input.instructions.forEach(instruction => burn(instruction.programIdIndex, instruction.accountKeyIndexes, instruction.data));
  input.innerInstructions.forEach(group => group.instructions.forEach(instruction => {
    // RPC inner instruction data is base58, unlike CompiledInstruction.data.
    const decoded = decodeBase58(instruction.data);
    burn(instruction.programIdIndex, instruction.accounts, decoded);
  }));
  return amounts;
}

function decodeBase58(value: string) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let result = 0n;
  for (const char of value) {
    const index = alphabet.indexOf(char);
    if (index < 0) throw new Error("Invalid base58 instruction data");
    result = result * 58n + BigInt(index);
  }
  let hex = result.toString(16);
  if (hex.length % 2) hex = `0${hex}`;
  const bytes = hex ? Buffer.from(hex, "hex") : Buffer.alloc(0);
  const zeros = value.match(/^1+/)?.[0].length ?? 0;
  return Buffer.concat([Buffer.alloc(zeros), bytes]);
}
