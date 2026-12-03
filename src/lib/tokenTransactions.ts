import {
  createBurnCheckedInstruction,
  getAccount,
  getAssociatedTokenAddress,
  getMint,
  TokenAccountNotFoundError,
} from "@solana/spl-token";
import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { formatUnits, parseUnits } from "viem";
import { MONITORING_BURN_QSHIFT } from "@contracts/qshift";

function connection() {
  return new Connection(import.meta.env.VITE_SOLANA_RPC_URL ?? "https://solana-rpc.publicnode.com", "confirmed");
}

function solanaProvider() {
  const provider = window.phantom?.solana ?? window.solana;
  if (!provider) throw new Error("Solana wallet is unavailable");
  return provider;
}

export async function readQshiftAccount(ownerAddress: string, mintAddress: string) {
  const rpc = connection();
  const owner = new PublicKey(ownerAddress);
  const mintKey = new PublicKey(mintAddress);
  const [mint, tokenAddress] = await Promise.all([
    getMint(rpc, mintKey),
    getAssociatedTokenAddress(mintKey, owner),
  ]);
  try {
    const account = await getAccount(rpc, tokenAddress);
    return {
      address: tokenAddress.toBase58(),
      balance: formatUnits(account.amount, mint.decimals),
      rawBalance: account.amount,
      decimals: mint.decimals,
    };
  } catch (error) {
    if (error instanceof TokenAccountNotFoundError) {
      return { address: tokenAddress.toBase58(), balance: "0", rawBalance: 0n, decimals: mint.decimals };
    }
    throw error;
  }
}

export async function burnQshiftForMonitoring(input: { owner: string; mint: string }) {
  const provider = solanaProvider();
  const rpc = connection();
  const owner = new PublicKey(input.owner);
  const mint = new PublicKey(input.mint);
  const account = await readQshiftAccount(input.owner, input.mint);
  const amount = parseUnits(MONITORING_BURN_QSHIFT, account.decimals);
  if (account.rawBalance < amount) {
    throw new Error(`This wallet needs at least ${MONITORING_BURN_QSHIFT} QSHIFT in its associated token account`);
  }

  const transaction = new Transaction().add(
    createBurnCheckedInstruction(new PublicKey(account.address), mint, owner, amount, account.decimals),
  );
  const latest = await rpc.getLatestBlockhash("confirmed");
  transaction.recentBlockhash = latest.blockhash;
  transaction.feePayer = owner;

  let signature: string;
  if (provider.signAndSendTransaction) {
    signature = (await provider.signAndSendTransaction(transaction)).signature;
  } else if (provider.signTransaction) {
    const signed = await provider.signTransaction(transaction);
    signature = await rpc.sendRawTransaction(signed.serialize());
  } else {
    throw new Error("This wallet cannot sign Solana burn transactions");
  }
  const confirmation = await rpc.confirmTransaction({ signature, ...latest }, "confirmed");
  if (confirmation.value.err) throw new Error("The QSHIFT burn transaction failed on-chain");
  return signature;
}
