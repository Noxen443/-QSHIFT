import { PublicKey } from "@solana/web3.js";
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { VAULT_ABI, type SupportedChain } from "../../contracts/qshift.js";
import { withSolanaConnection } from "./solana.js";

export async function readVaultStatus(chain: SupportedChain, vaultAddress: string) {
  if (chain === "ethereum") {
    const client = createPublicClient({
      chain: mainnet,
      transport: http(process.env.ETHEREUM_RPC_URL ?? "https://ethereum-rpc.publicnode.com", { timeout: 15_000 }),
    });
    const [closed, requestedAt] = await Promise.all([
      client.readContract({ address: vaultAddress as `0x${string}`, abi: VAULT_ABI, functionName: "closed" }),
      client.readContract({ address: vaultAddress as `0x${string}`, abi: VAULT_ABI, functionName: "recoveryRequestedAt" }),
    ]);
    return { closed, recoveryRequestedAt: requestedAt > 0n ? new Date(Number(requestedAt) * 1000) : null };
  }
  return withSolanaConnection(async (connection) => {
    const account = await connection.getAccountInfo(new PublicKey(vaultAddress), "confirmed");
    if (!account) return { closed: true, recoveryRequestedAt: null };
    if (account.data.length < 153) throw new Error("Unrecognized Solana vault account");
    const closed = account.data[152] === 1;
    const requestedAt = account.data.readBigInt64LE(144);
    return { closed, recoveryRequestedAt: requestedAt > 0n ? new Date(Number(requestedAt) * 1000) : null };
  });
}
