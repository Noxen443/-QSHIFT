import { Connection } from "@solana/web3.js";

const DEFAULT_SOLANA_RPCS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
];

export const SOLANA_RPC_ENDPOINTS = [...new Set([
  process.env.SOLANA_RPC_URL,
  process.env.VITE_SOLANA_RPC_URL,
  ...DEFAULT_SOLANA_RPCS,
].filter((endpoint): endpoint is string => Boolean(endpoint)))];

export function createSolanaConnection(endpoint: string) {
  return new Connection(endpoint, {
    commitment: "confirmed",
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) }),
  });
}

export async function withSolanaConnection<T>(operation: (connection: Connection) => Promise<T>) {
  const errors: unknown[] = [];
  for (const endpoint of SOLANA_RPC_ENDPOINTS) {
    try {
      return await operation(createSolanaConnection(endpoint));
    } catch (error) {
      errors.push(error);
    }
  }
  throw new AggregateError(errors, "All configured Solana RPC endpoints failed");
}
