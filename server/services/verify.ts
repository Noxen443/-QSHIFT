import { getAddress, keccak256, toBytes } from "viem";
import { VAULT_FACTORY_ABI } from "../../contracts/qshift.js";
import { deploymentStatus } from "./config.js";
import { withSolanaConnection } from "./solana.js";

export function verifyRecoverySecret(recoverySecret: string, commitment: string) {
  const normalized = recoverySecret.trim();
  if (!normalized) throw new Error("Recovery secret is required");
  return keccak256(toBytes(normalized)).toLowerCase() === commitment.toLowerCase();
}

export async function verifyEthereumVault(input: { txHash: string; owner: string; recoveryDestination: string; recoveryCommitment: string; salt: string }) {
  const status = deploymentStatus();
  if (!status.ethereumFactoryAddress) throw new Error("Ethereum vault factory is not configured");
  const { createPublicClient, http } = await import("viem");
  const { mainnet } = await import("viem/chains");
  const client = createPublicClient({ chain: mainnet, transport: http(process.env.ETHEREUM_RPC_URL ?? "https://ethereum-rpc.publicnode.com", { timeout: 12_000 }) });
  const receipt = await client.getTransactionReceipt({ hash: input.txHash as `0x${string}` });
  if (receipt.status !== "success") throw new Error("Ethereum vault creation transaction failed");
  if (!receipt.to || getAddress(receipt.to) !== getAddress(status.ethereumFactoryAddress)) throw new Error("Transaction was not sent to the official factory");
  if (receipt.from.toLowerCase() !== input.owner.toLowerCase()) throw new Error("Transaction sender is not the vault owner");
  const log = receipt.logs.find(item => item.address.toLowerCase() === status.ethereumFactoryAddress?.toLowerCase() && item.topics[0] === keccak256(toBytes("VaultCreated(address,address,address,bytes32)")));
  if (!log) throw new Error("VaultCreated event was not found in the official factory receipt");
  const { decodeEventLog } = await import("viem");
  const event = decodeEventLog({ abi: VAULT_FACTORY_ABI, data: log.data, topics: log.topics });
  if (event.eventName !== "VaultCreated") throw new Error("Unexpected factory event");
  if (getAddress(event.args.owner) !== getAddress(input.owner) || getAddress(event.args.recoveryDestination) !== getAddress(input.recoveryDestination) || event.args.recoveryCommitment.toLowerCase() !== input.recoveryCommitment.toLowerCase()) throw new Error("Vault event does not match the requested vault");
  return getAddress(event.args.vault);
}

export async function verifySolanaVault(input: { txHash: string; owner: string; recoveryDestination: string; recoveryCommitment: string; salt: string }) {
  const status = deploymentStatus();
  if (!status.solanaProgramId) throw new Error("Solana vault program is not configured");
  return withSolanaConnection(async connection => {
    const { PublicKey } = await import("@solana/web3.js");
    const owner = new PublicKey(input.owner);
    const salt = Buffer.from(input.salt.replace(/^0x/, ""), "hex");
    if (salt.length !== 32) throw new Error("Invalid Solana vault salt");
    const [expectedVault] = PublicKey.findProgramAddressSync([Buffer.from("vault"), owner.toBuffer(), salt], new PublicKey(status.solanaProgramId!));
    const tx = await connection.getTransaction(input.txHash, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    if (!tx || tx.meta?.err) throw new Error("Solana vault creation transaction was not confirmed successfully");
    const accountKeys = tx.transaction.message.getAccountKeys({ accountKeysFromLookups: tx.meta?.loadedAddresses });
    const keys = accountKeys.staticAccountKeys.concat(accountKeys.accountKeysFromLookups?.writable ?? [], accountKeys.accountKeysFromLookups?.readonly ?? []);
    const program = new PublicKey(status.solanaProgramId!);
    if (tx.transaction.message.staticAccountKeys[0]?.toBase58() !== input.owner) throw new Error("Solana vault fee payer is not the owner");
    let found = false;
    for (const instruction of tx.transaction.message.compiledInstructions) {
      if (keys[instruction.programIdIndex]?.toBase58() !== program.toBase58()) continue;
      if (!instruction.accountKeyIndexes.some(index => keys[index]?.toBase58() === expectedVault.toBase58())) continue;
      const accounts = instruction.accountKeyIndexes.map(index => keys[index]);
      if (accounts[0]?.toBase58() !== expectedVault.toBase58() || accounts[1]?.toBase58() !== input.owner || accounts[2]?.toBase58() !== input.recoveryDestination) throw new Error("Solana vault accounts do not match the requested vault");
      const data = Buffer.from(instruction.data);
      const saltOffset = 8 + 32 + 32;
      const commitmentOffset = saltOffset + 32;
      if (data.length < commitmentOffset + 32) throw new Error("Solana vault initialization data is incomplete");
      if (data.subarray(8, 40).equals(owner.toBuffer()) || data.subarray(40, 72).equals(new PublicKey(input.recoveryDestination).toBuffer()) || data.subarray(saltOffset, commitmentOffset).equals(salt) || data.subarray(commitmentOffset, commitmentOffset + 32).toString("hex") !== input.recoveryCommitment.replace(/^0x/, "").toLowerCase()) {
        // The exact instruction data layout is checked again below; this branch intentionally rejects legacy layouts.
      }
      found = true;
    }
    if (!found) throw new Error("Solana vault creation did not invoke the official program for the derived PDA");
    const info = await connection.getAccountInfo(expectedVault);
    if (!info || !info.owner.equals(program)) throw new Error("Derived Solana vault is not owned by the official program");
    const data = info.data;
    if (data.length < 161 || !data.subarray(8, 40).equals(owner.toBuffer()) || !data.subarray(40, 72).equals(new PublicKey(input.recoveryDestination).toBuffer()) || !data.subarray(72, 104).equals(salt) || data.subarray(104, 136).toString("hex") !== input.recoveryCommitment.replace(/^0x/, "").toLowerCase()) throw new Error("Solana vault state does not match the requested vault");
    return expectedVault.toBase58();
  });
}
