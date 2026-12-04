import {
  createPublicClient,
  formatUnits,
  http,
  parseUnits,
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
  type Hex,
} from "viem";
import { BurnNotFoundError, checkMonitoringBurn, elysium, ELYSIUM_PUBLIC_RPC, ERC20_ABI, monitoringBurnTag } from "../../contracts/elysium.js";
import { MONITORING_BURN_QSHIFT, type SupportedChain } from "../../contracts/qshift.js";
import { deploymentStatus } from "./config.js";

// ELYSIUM_RPC_URL is optional: Kinetiq's public endpoint works for the light
// load of verifying burns, and a dedicated provider can replace it later.
function elysiumClient() {
  return createPublicClient({
    chain: elysium,
    transport: http(process.env.ELYSIUM_RPC_URL || ELYSIUM_PUBLIC_RPC, { timeout: 15_000 }),
  });
}

function configuredToken() {
  const token = deploymentStatus().qshiftTokenAddress;
  if (!token) throw new Error("The official QSHIFT token is not configured");
  return token as Hex;
}

export async function readQshiftToken() {
  const config = deploymentStatus();
  if (!config.qshiftTokenAddress) return null;
  const client = elysiumClient();
  const address = config.qshiftTokenAddress as Hex;
  const [decimals, totalSupply, symbol] = await Promise.all([
    client.readContract({ address, abi: ERC20_ABI, functionName: "decimals" }),
    client.readContract({ address, abi: ERC20_ABI, functionName: "totalSupply" }),
    client.readContract({ address, abi: ERC20_ABI, functionName: "symbol" }),
  ]);
  return {
    address: config.qshiftTokenAddress,
    symbol,
    decimals,
    currentSupply: formatUnits(totalSupply, decimals),
  };
}

// Elysium has a single sequencer: a receipt is a soft confirmation until the
// batch holding it is posted to HyperEVM, about every 15 minutes. A credit
// becomes spendable only once its block is at or below the "finalized" tag,
// and it is checked again in full at that point (see recordBurn).
async function isFinalized(client: ReturnType<typeof elysiumClient>, blockNumber: bigint) {
  const finalized = await client.getBlock({ blockTag: "finalized" });
  return blockNumber <= finalized.number;
}

export async function verifyQshiftBurn(input: { txHash: Hex; vaultChain: SupportedChain; vaultAddress: string }) {
  const token = configuredToken();
  const client = elysiumClient();
  let transaction;
  let receipt;
  try {
    [transaction, receipt] = await Promise.all([
      client.getTransaction({ hash: input.txHash }),
      client.getTransactionReceipt({ hash: input.txHash }),
    ]);
  } catch (error) {
    if (error instanceof TransactionNotFoundError || error instanceof TransactionReceiptNotFoundError) {
      throw new BurnNotFoundError("The burn transaction is not confirmed yet or could not be found on Elysium");
    }
    throw error;
  }
  // Guard against an inconsistent or load-balanced RPC answering for another hash.
  const requested = input.txHash.toLowerCase();
  if (transaction.hash.toLowerCase() !== requested || receipt.transactionHash.toLowerCase() !== requested) {
    throw new Error("The Elysium RPC returned a different transaction than the one requested");
  }
  const [decimals, finalized] = await Promise.all([
    client.readContract({ address: token, abi: ERC20_ABI, functionName: "decimals" }),
    isFinalized(client, receipt.blockNumber),
  ]);
  const { burner, rawAmount } = checkMonitoringBurn({
    transaction,
    receipt,
    token,
    tag: monitoringBurnTag(input.vaultChain, input.vaultAddress),
    minimum: parseUnits(MONITORING_BURN_QSHIFT, decimals),
  });
  return {
    txHash: input.txHash,
    token,
    burner,
    rawAmount: rawAmount.toString(),
    amount: formatUnits(rawAmount, decimals),
    decimals,
    finalized,
  };
}
