import { PublicKey } from "@solana/web3.js";
import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { VAULT_ABI, type SupportedChain } from "../../contracts/qshift.js";
import { withSolanaConnection } from "./solana.js";

export type OnchainVaultState = {
  status: "active" | "recovery_pending" | "closed";
  recoveryRequestedAt?: Date | null;
  recoveryExecuteAfter?: Date | null;
};

export async function readVaultStatus(input: { chain: SupportedChain; address: string; owner: string }): Promise<OnchainVaultState> {
  if (input.chain === "ethereum") return readEthereumVault(input.address);
  return readSolanaVault(input.address, input.owner);
}

async function readEthereumVault(address: string): Promise<OnchainVaultState> {
  const client = createPublicClient({ chain: mainnet, transport: http(process.env.ETHEREUM_RPC_URL ?? "https://ethereum-rpc.publicnode.com", { timeout: 12_000 }) });
  const vault = address as `0x${string}`;
  const [owner, recoveryDestination, recoveryCommitment, recoveryRequestedAt, recoveryExecuteAfter, closed] = await Promise.all([
    client.readContract({ address: vault, abi: VAULT_ABI, functionName: "owner" }),
    client.readContract({ address: vault, abi: VAULT_ABI, functionName: "recoveryDestination" }),
    client.readContract({ address: vault, abi: VAULT_ABI, functionName: "recoveryCommitment" }),
    client.readContract({ address: vault, abi: VAULT_ABI, functionName: "recoveryRequestedAt" }),
    client.readContract({ address: vault, abi: VAULT_ABI, functionName: "recoveryExecuteAfter" }),
    client.readContract({ address: vault, abi: VAULT_ABI, functionName: "closed" }),
  ]);
  if (owner === "0x0000000000000000000000000000000000000000" && recoveryDestination === "0x0000000000000000000000000000000000000000" && recoveryCommitment === `0x${"0".repeat(64)}`) {
    throw new Error("Ethereum vault is not initialized");
  }
  if (closed) return { status: "closed", recoveryRequestedAt: null, recoveryExecuteAfter: null };
  return {
    status: recoveryRequestedAt > 0n ? "recovery_pending" : "active",
    recoveryRequestedAt: recoveryRequestedAt > 0n ? new Date(Number(recoveryRequestedAt) * 1000) : null,
    recoveryExecuteAfter: recoveryExecuteAfter > 0n ? new Date(Number(recoveryExecuteAfter) * 1000) : null,
  };
}

async function readSolanaVault(address: string, owner: string): Promise<OnchainVaultState> {
  return withSolanaConnection(async (connection) => {
    const info = await connection.getAccountInfo(new PublicKey(address));
    if (!info) throw new Error("Solana vault account not found");
    // Anchor layout: 8-byte discriminator + 32-byte owner + 32-byte recovery destination + 32-byte salt + 32-byte recovery commitment + fields.
    // Offsets below are checked against programs/qshift-vault/src/lib.rs::VaultState.
    const data = info.data;
    if (data.length < 161) throw new Error("Solana vault account is too small");
    const storedOwner = new PublicKey(data.subarray(8, 40)).toBase58();
    if (storedOwner !== owner) throw new Error("Solana vault owner mismatch");
    const recoveryCommitment = data.subarray(104, 136);
    const requestedAt = readI64(data, 136);
    const executeAfter = readI64(data, 144);
    const closed = data[152] === 1;
    if (recoveryCommitment.every(byte => byte === 0)) throw new Error("Solana vault is not initialized");
    if (closed) return { status: "closed", recoveryRequestedAt: null, recoveryExecuteAfter: null };
    return {
      status: requestedAt > 0n ? "recovery_pending" : "active",
      recoveryRequestedAt: requestedAt > 0n ? new Date(Number(requestedAt) * 1000) : null,
      recoveryExecuteAfter: executeAfter > 0n ? new Date(Number(executeAfter) * 1000) : null,
    };
  });
}

function readI64(data: Buffer, offset: number) {
  return data.readBigInt64LE(offset);
}
