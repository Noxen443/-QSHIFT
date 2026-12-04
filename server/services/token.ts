import { getMint } from "@solana/spl-token";
import { PublicKey, type ParsedInstruction } from "@solana/web3.js";
import { formatUnits, parseUnits } from "viem";
import { MONITORING_BURN_QSHIFT } from "../../contracts/qshift.js";
import { deploymentStatus } from "./config.js";
import { withSolanaConnection } from "./solana.js";

export async function readQshiftMint() {
  const config = deploymentStatus();
  if (!config.qshiftMint) return null;
  const mint = await withSolanaConnection((connection) => getMint(connection, new PublicKey(config.qshiftMint!)));
  return {
    mint: config.qshiftMint,
    decimals: mint.decimals,
    currentSupply: formatUnits(mint.supply, mint.decimals),
  };
}

export function extractQshiftBurnAmounts(instructions: readonly unknown[], owner: string, officialMint: string) {
  const amounts: bigint[] = [];
  for (const value of instructions) {
    if (!value || typeof value !== "object" || !("parsed" in value)) continue;
    const instruction = value as ParsedInstruction;
    if (instruction.program !== "spl-token") continue;
    const parsed = instruction.parsed as { type?: string; info?: Record<string, unknown> };
    if (parsed.type !== "burn" && parsed.type !== "burnChecked") continue;
    const info = parsed.info;
    if (!info || info.mint !== officialMint) continue;
    if (info.owner !== owner && info.authority !== owner) continue;
    const tokenAmount = info.tokenAmount as { amount?: unknown } | undefined;
    const raw = tokenAmount?.amount ?? info.amount;
    if (typeof raw === "string" && /^\d+$/.test(raw)) amounts.push(BigInt(raw));
  }
  return amounts;
}

export async function verifyQshiftBurn(input: { signature: string; owner: string }) {
  const config = deploymentStatus();
  if (!config.qshiftMint) throw new Error("The official QSHIFT mint is not configured");
  return withSolanaConnection(async (connection) => {
    const [transaction, mint] = await Promise.all([
      connection.getParsedTransaction(input.signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      }),
      getMint(connection, new PublicKey(config.qshiftMint!)),
    ]);
    if (!transaction) throw new Error("The burn transaction is not confirmed or could not be found");
    if (transaction.meta?.err) throw new Error("The burn transaction failed on-chain");

    const ownerIsSigner = transaction.transaction.message.accountKeys.some(
      (key) => key.signer && key.pubkey.toBase58() === input.owner,
    );
    if (!ownerIsSigner) throw new Error("The vault owner did not sign this burn transaction");

    const matches = extractQshiftBurnAmounts(
      transaction.transaction.message.instructions,
      input.owner,
      config.qshiftMint!,
    );
    if (matches.length !== 1) throw new Error("Expected exactly one QSHIFT burn signed by the vault owner");
    const minimum = parseUnits(MONITORING_BURN_QSHIFT, mint.decimals);
    if (matches[0] < minimum) {
      throw new Error(`At least ${MONITORING_BURN_QSHIFT} QSHIFT must be burned for monitoring activation`);
    }
    return {
      signature: input.signature,
      mint: config.qshiftMint!,
      rawAmount: matches[0].toString(),
      amount: formatUnits(matches[0], mint.decimals),
      decimals: mint.decimals,
    };
  });
}
