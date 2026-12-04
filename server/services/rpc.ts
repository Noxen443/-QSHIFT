import { PublicKey, SystemProgram } from "@solana/web3.js";
import { createPublicClient, formatEther, http, isAddress } from "viem";
import { mainnet } from "viem/chains";
import { withSolanaConnection } from "./solana.js";

const ETHEREUM_RPC = process.env.ETHEREUM_RPC_URL ?? "https://ethereum-rpc.publicnode.com";

export function validAddress(chain: "solana" | "ethereum", address: string) {
  if (chain === "ethereum") return isAddress(address);
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

// EIP-7702 (live on mainnet since the Pectra upgrade): a normal wallet that
// delegates to a smart-account implementation carries the code
// 0xef0100 || <20-byte implementation address>. Its private key still controls
// it, so for a key-exposure scan it is a wallet, not a contract.
const EIP7702_DELEGATION_RE = /^0xef0100[0-9a-f]{40}$/i;

export function ethereumAccountKind(bytecode: string | undefined, balance: bigint, nonce: number) {
  if (bytecode && bytecode !== "0x" && !EIP7702_DELEGATION_RE.test(bytecode)) return "contract" as const;
  return balance === 0n && nonce === 0 ? ("unfunded" as const) : ("wallet" as const);
}

export async function readEthereumWallet(address: string) {
  if (!isAddress(address)) throw new Error("Invalid Ethereum address");
  const client = createPublicClient({ chain: mainnet, transport: http(ETHEREUM_RPC, { timeout: 12_000 }) });
  const [balance, bytecode, nonce] = await Promise.all([
    client.getBalance({ address }),
    client.getBytecode({ address }),
    client.getTransactionCount({ address }),
  ]);
  return {
    balance: `${Number(formatEther(balance)).toLocaleString("en-US", { maximumFractionDigits: 6 })} ETH`,
    accountKind: ethereumAccountKind(bytecode, balance, nonce),
    hasActivity: nonce > 0,
  };
}

export async function readSolanaWallet(address: string) {
  const key = new PublicKey(address);
  return withSolanaConnection(async (connection) => {
    const [balance, account, signatures] = await Promise.all([
      connection.getBalance(key),
      connection.getAccountInfo(key),
      connection.getSignaturesForAddress(key, { limit: 1 }),
    ]);
    // Every funded account has account info, so "has an account" is not the
    // same as "is a contract". Only accounts owned by a program other than the
    // System Program (PDAs, token accounts, ...) are program-controlled.
    const accountKind = !account
      ? ("unfunded" as const)
      : account.executable
        ? ("program" as const)
        : account.owner.equals(SystemProgram.programId)
          ? ("wallet" as const)
          : ("contract" as const);
    return {
      balance: `${(balance / 1_000_000_000).toLocaleString("en-US", { maximumFractionDigits: 6 })} SOL`,
      accountKind,
      hasActivity: signatures.length > 0,
    };
  });
}
