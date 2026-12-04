import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  createPublicClient,
  custom,
  encodeFunctionData,
  hexToBytes,
  numberToHex,
  parseEther,
} from "viem";
import { mainnet } from "viem/chains";
import { VAULT_ABI, VAULT_FACTORY_ABI, type DeploymentStatus, type SupportedChain } from "@contracts/qshift";
import { ensureEthereumMainnet, ethereumProvider, toHexChainId, ETHEREUM_MAINNET } from "./evmChain";
import { buildCommitment, randomBytes32, type RecoveryMaterial } from "./recovery";

function solanaProvider() {
  const provider = window.phantom?.solana ?? window.solana;
  if (!provider) throw new Error("Solana wallet is unavailable");
  return provider;
}

export async function prepareVault(input: {
  chain: SupportedChain;
  owner: string;
  recoveryAddress: string;
  delaySeconds: number;
  config: DeploymentStatus;
}): Promise<RecoveryMaterial> {
  const salt = randomBytes32();
  const secret = randomBytes32();
  let vaultAddress: string;
  if (input.chain === "ethereum") {
    if (!input.config.ethereumFactoryAddress) throw new Error("Ethereum factory address is not configured");
    const provider = ethereumProvider();
    await ensureEthereumMainnet(provider);
    const client = createPublicClient({ chain: mainnet, transport: custom(provider) });
    vaultAddress = await client.readContract({
      address: input.config.ethereumFactoryAddress as `0x${string}`,
      abi: VAULT_FACTORY_ABI,
      functionName: "predictVault",
      args: [
        input.owner as `0x${string}`,
        input.recoveryAddress as `0x${string}`,
        BigInt(input.delaySeconds),
        salt,
      ],
    });
  } else {
    if (!input.config.solanaProgramId) throw new Error("Solana program ID is not configured");
    const [vault] = PublicKey.findProgramAddressSync(
      [
        new TextEncoder().encode("vault"),
        new PublicKey(input.owner).toBytes(),
        hexToBytes(salt),
      ],
      new PublicKey(input.config.solanaProgramId),
    );
    vaultAddress = vault.toBase58();
  }
  return {
    secret,
    salt,
    vaultAddress,
    commitment: buildCommitment({
      chain: input.chain,
      vaultAddress,
      secret,
      recoveryAddress: input.recoveryAddress,
    }),
  };
}

// The transaction was mined and failed: nothing to register, start again.
export class VaultTransactionRevertedError extends Error {
  override name = "VaultTransactionRevertedError";
}

export async function createEthereumVault(input: {
  owner: string;
  recoveryAddress: string;
  delaySeconds: number;
  material: RecoveryMaterial;
  amount: string;
  factoryAddress: string;
  // Called with the hash as soon as the wallet sends, before waiting. If the
  // wait then fails, the caller registers that hash instead of sending a second
  // createVault (which would revert: the vault address is already taken).
  onSent?: (hash: string) => void;
}) {
  const provider = ethereumProvider();
  await ensureEthereumMainnet(provider);
  const data = encodeFunctionData({
    abi: VAULT_FACTORY_ABI,
    functionName: "createVault",
    args: [
      input.recoveryAddress as `0x${string}`,
      input.material.commitment,
      BigInt(input.delaySeconds),
      input.material.salt,
    ],
  });
  const hash = (await provider.request({
    method: "eth_sendTransaction",
    params: [{
      from: input.owner,
      to: input.factoryAddress,
      data,
      // The wallet refuses the transaction if it moved to another network
      // after the check above.
      chainId: toHexChainId(ETHEREUM_MAINNET.chainId),
      value: numberToHex(parseEther(input.amount || "0")),
    }],
  })) as `0x${string}`;
  input.onSent?.(hash);
  const client = createPublicClient({ chain: mainnet, transport: custom(provider) });
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new VaultTransactionRevertedError("Ethereum vault transaction reverted");
  return hash;
}

async function discriminator(name: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`global:${name}`));
  return new Uint8Array(digest).slice(0, 8);
}

export async function createSolanaVault(input: {
  owner: string;
  recoveryAddress: string;
  delaySeconds: number;
  material: RecoveryMaterial;
  amount: string;
  programId: string;
  onSent?: (signature: string) => void;
}) {
  const provider = solanaProvider();
  const connection = new Connection(import.meta.env.VITE_SOLANA_RPC_URL ?? "https://solana-rpc.publicnode.com", "confirmed");
  const owner = new PublicKey(input.owner);
  const recovery = new PublicKey(input.recoveryAddress);
  const vault = new PublicKey(input.material.vaultAddress);
  const programId = new PublicKey(input.programId);
  const prefix = await discriminator("create_vault");
  const data = new Uint8Array(8 + 32 + 32 + 8 + 32);
  data.set(prefix, 0);
  data.set(recovery.toBytes(), 8);
  data.set(hexToBytes(input.material.commitment), 40);
  new DataView(data.buffer).setBigUint64(72, BigInt(input.delaySeconds), true);
  data.set(hexToBytes(input.material.salt), 80);

  const instruction = new TransactionInstruction({
    programId,
    keys: [
      { pubkey: owner, isSigner: true, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: recovery, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: data as unknown as Buffer,
  });
  const transaction = new Transaction();
  transaction.add(instruction);
  const lamports = Math.round(Number(input.amount || "0") * 1_000_000_000);
  if (lamports > 0) {
    transaction.add(SystemProgram.transfer({ fromPubkey: owner, toPubkey: vault, lamports }));
  }
  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = latest.blockhash;
  transaction.feePayer = owner;

  let signature: string;
  if (provider.signAndSendTransaction) {
    signature = (await provider.signAndSendTransaction(transaction)).signature;
  } else if (provider.signTransaction) {
    const signed = await provider.signTransaction(transaction);
    signature = await connection.sendRawTransaction(signed.serialize());
  } else {
    throw new Error("This wallet cannot sign Solana transactions");
  }
  input.onSent?.(signature);
  await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  return signature;
}


async function sendEthereumVaultAction(input: {
  owner: string;
  vaultAddress: string;
  functionName: "withdraw" | "requestRecovery" | "executeRecovery";
  secret: `0x${string}`;
  tokens?: `0x${string}`[];
}) {
  const provider = ethereumProvider();
  await ensureEthereumMainnet(provider);
  const data = input.functionName === "requestRecovery"
    ? encodeFunctionData({ abi: VAULT_ABI, functionName: "requestRecovery", args: [input.secret] })
    : encodeFunctionData({ abi: VAULT_ABI, functionName: input.functionName, args: [input.secret, input.tokens ?? []] });
  const hash = (await provider.request({
    method: "eth_sendTransaction",
    params: [{ from: input.owner, to: input.vaultAddress, data, chainId: toHexChainId(ETHEREUM_MAINNET.chainId) }],
  })) as `0x${string}`;
  const client = createPublicClient({ chain: mainnet, transport: custom(provider) });
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error("Vault transaction reverted");
  return hash;
}

export async function sendSolanaVaultAction(input: {
  payer: string;
  vaultAddress: string;
  recoveryAddress: string;
  programId: string;
  action: "withdraw" | "request_recovery" | "execute_recovery";
  secret: `0x${string}`;
}) {
  const provider = solanaProvider();
  const connection = new Connection(import.meta.env.VITE_SOLANA_RPC_URL ?? "https://solana-rpc.publicnode.com", "confirmed");
  const payer = new PublicKey(input.payer);
  const vault = new PublicKey(input.vaultAddress);
  const recovery = new PublicKey(input.recoveryAddress);
  const programId = new PublicKey(input.programId);
  const data = new Uint8Array(40);
  data.set(await discriminator(input.action), 0);
  data.set(hexToBytes(input.secret), 8);
  const keys = input.action === "request_recovery"
    ? [
        { pubkey: payer, isSigner: true, isWritable: true },
        { pubkey: vault, isSigner: false, isWritable: true },
      ]
    : [
        { pubkey: payer, isSigner: true, isWritable: true },
        { pubkey: vault, isSigner: false, isWritable: true },
        { pubkey: recovery, isSigner: false, isWritable: true },
      ];
  const transaction = new Transaction().add(new TransactionInstruction({ programId, keys, data: data as unknown as Buffer }));
  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = latest.blockhash;
  transaction.feePayer = payer;
  let signature: string;
  if (provider.signAndSendTransaction) {
    signature = (await provider.signAndSendTransaction(transaction)).signature;
  } else if (provider.signTransaction) {
    const signed = await provider.signTransaction(transaction);
    signature = await connection.sendRawTransaction(signed.serialize());
  } else {
    throw new Error("This wallet cannot sign Solana transactions");
  }
  await connection.confirmTransaction({ signature, ...latest }, "confirmed");
  return signature;
}

export { sendEthereumVaultAction };
