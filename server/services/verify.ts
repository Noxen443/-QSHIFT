import { PublicKey } from "@solana/web3.js";
import { createPublicClient, http, isAddress, parseEventLogs } from "viem";
import { mainnet } from "viem/chains";
import { VAULT_FACTORY_ABI } from "../../contracts/qshift.js";
import { deploymentStatus } from "./config.js";
import { withSolanaConnection } from "./solana.js";

type VaultProof = {
  owner: string;
  vault: string;
  recovery: string;
  commitment: string;
  delaySeconds: number;
  txHash: string;
};

export async function verifyEthereumVault(input: VaultProof) {
  const config = deploymentStatus();
  if (!config.ethereumFactoryAddress || !isAddress(config.ethereumFactoryAddress)) {
    throw new Error("Ethereum vault factory is not configured");
  }
  const client = createPublicClient({
    chain: mainnet,
    transport: http(process.env.ETHEREUM_RPC_URL ?? "https://ethereum-rpc.publicnode.com", { timeout: 15_000 }),
  });
  const receipt = await client.getTransactionReceipt({ hash: input.txHash as `0x${string}` });
  if (receipt.status !== "success" || receipt.from.toLowerCase() !== input.owner.toLowerCase()) {
    throw new Error("Vault activation transaction is not successful or belongs to another owner");
  }
  const events = parseEventLogs({ abi: VAULT_FACTORY_ABI, logs: receipt.logs, eventName: "VaultCreated" });
  const created = events.find(
    (event) =>
      event.address.toLowerCase() === config.ethereumFactoryAddress?.toLowerCase() &&
      event.args.vault.toLowerCase() === input.vault.toLowerCase() &&
      event.args.owner.toLowerCase() === input.owner.toLowerCase() &&
      event.args.recovery.toLowerCase() === input.recovery.toLowerCase() &&
      event.args.commitment.toLowerCase() === input.commitment.toLowerCase() &&
      event.args.recoveryDelay === BigInt(input.delaySeconds),
  );
  if (!created) throw new Error("No VaultCreated event matches all submitted vault parameters");
  const code = await client.getBytecode({ address: input.vault as `0x${string}` });
  if (!code) throw new Error("Vault contract has no deployed code");
}

export async function verifySolanaVault(input: VaultProof & { salt: string }) {
  const config = deploymentStatus();
  if (!config.solanaProgramId) throw new Error("Solana vault program is not configured");
  const programId = new PublicKey(config.solanaProgramId);
  const owner = new PublicKey(input.owner);
  const recovery = new PublicKey(input.recovery);
  const vault = new PublicKey(input.vault);
  const salt = Uint8Array.from((input.salt.match(/[a-fA-F0-9]{2}/g) ?? []).map((byte) => Number.parseInt(byte, 16)));
  if (salt.length !== 32) throw new Error("Invalid vault salt");
  const [expectedVault] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("vault"), owner.toBytes(), salt],
    programId,
  );
  if (!expectedVault.equals(vault)) throw new Error("Vault PDA does not match the owner and salt");

  return withSolanaConnection(async (connection) => {
    const transaction = await connection.getTransaction(input.txHash, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (!transaction || transaction.meta?.err) throw new Error("Solana activation is not confirmed");
    const keys = transaction.transaction.message.getAccountKeys().staticAccountKeys.map((key) => key.toBase58());
    if (!keys.includes(config.solanaProgramId!) || !keys.includes(input.vault) || keys[0] !== input.owner) {
      throw new Error("Solana transaction does not match the vault and owner");
    }
    const account = await connection.getAccountInfo(vault, "confirmed");
    if (!account || account.owner.toBase58() !== config.solanaProgramId) {
      throw new Error("Vault account is not owned by the configured QSHIFT program");
    }
    if (account.data.length < 154) throw new Error("Unrecognized Solana vault account layout");
    const data = account.data;
    const commitment = Uint8Array.from((input.commitment.match(/[a-fA-F0-9]{2}/g) ?? []).map((byte) => Number.parseInt(byte, 16)));
    const matches = new PublicKey(data.subarray(8, 40)).equals(owner)
      && new PublicKey(data.subarray(40, 72)).equals(recovery)
      && data.subarray(72, 104).equals(Buffer.from(commitment))
      && data.readBigUInt64LE(104) === BigInt(input.delaySeconds)
      && data.subarray(112, 144).equals(Buffer.from(salt))
      && data.readBigInt64LE(144) === 0n
      && data[152] === 0;
    if (!matches) throw new Error("Confirmed Solana account does not match the submitted vault parameters");
  });
}
