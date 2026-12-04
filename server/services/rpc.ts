import { PublicKey } from "@solana/web3.js";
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
    accountKind: bytecode ? ("contract" as const) : balance === 0n && nonce === 0 ? ("unfunded" as const) : ("wallet" as const),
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
    const isProgram = account?.executable ?? false;
    return {
      balance: `${(balance / 1_000_000_000).toLocaleString("en-US", { maximumFractionDigits: 6 })} SOL`,
      accountKind: isProgram ? ("program" as const) : account ? ("contract" as const) : ("wallet" as const),
      hasActivity: signatures.length > 0,
    };
  });
}
