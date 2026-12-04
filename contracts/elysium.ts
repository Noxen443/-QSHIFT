// QSHIFT lives once, as an ERC-20 on Elysium (Kinetiq's Arbitrum Orbit network
// that settles to Hyperliquid's HyperEVM and pays gas in HYPE). Burning it is
// what activates monitoring for a vault on Ethereum or on Solana.
//
// Shared by the browser (which builds the burn) and the server (which checks
// it), so both sides agree byte for byte on what a monitoring burn looks like.
import {
  concat,
  decodeFunctionData,
  encodeFunctionData,
  keccak256,
  parseEventLogs,
  size,
  slice,
  stringToBytes,
  type Hex,
  type Log,
} from "viem";
import { kinetiqElysium } from "viem/chains";
import type { SupportedChain } from "./qshift.js";

export const elysium = kinetiqElysium;
export const ELYSIUM_CHAIN_ID = kinetiqElysium.id;
export const ELYSIUM_PUBLIC_RPC = kinetiqElysium.rpcUrls.default.http[0];
export const ELYSIUM_EXPLORER = kinetiqElysium.blockExplorers.default.url;

// Tokens without a burn function are burned by sending them here. Most
// explorers and trackers treat this address as burned supply.
export const DEAD_ADDRESS = "0x000000000000000000000000000000000000dEaD" as const;
const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export const ERC20_ABI = [
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
  { type: "function", name: "symbol", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "string" }] },
  { type: "function", name: "totalSupply", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "burn",
    stateMutability: "nonpayable",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "value", type: "uint256", indexed: false },
    ],
  },
] as const;

export type BurnMethod = "burn" | "transfer";

// A burn names the vault it pays for: 32 bytes appended after the normal ERC-20
// call data. Solidity ignores trailing call data, so the token behaves exactly
// as for a plain burn, while the tag stays in the transaction for anyone to
// read. Because the vault is part of the transaction itself, a burn seen in the
// mempool cannot be claimed for a different vault, and the burner does not have
// to be the vault owner: any EVM wallet can pay for a Solana vault.
export function monitoringBurnTag(vaultChain: SupportedChain, vaultAddress: string): Hex {
  // Ethereum addresses are case-insensitive; Solana's base58 addresses are not.
  const normalized = vaultChain === "ethereum" ? vaultAddress.toLowerCase() : vaultAddress;
  return keccak256(stringToBytes(`qshift:monitoring:${vaultChain}:${normalized}`));
}

export function encodeMonitoringBurn(input: { method: BurnMethod; amount: bigint; tag: Hex }): Hex {
  const call = input.method === "burn"
    ? encodeFunctionData({ abi: ERC20_ABI, functionName: "burn", args: [input.amount] })
    : encodeFunctionData({ abi: ERC20_ABI, functionName: "transfer", args: [DEAD_ADDRESS, input.amount] });
  return concat([call, input.tag]);
}

export type BurnTransaction = {
  from: Hex;
  to: Hex | null;
  input: Hex;
  chainId?: number;
};

export type BurnReceipt = {
  status: "success" | "reverted";
  logs: readonly Log[];
};

const lower = (value: string) => value.toLowerCase();

// A burn that was read correctly but does not qualify. The message is safe to
// show to the user, unlike a network or RPC failure.
export class BurnRejectedError extends Error {
  override name = "BurnRejectedError";
}

// The transaction is not visible on Elysium yet: retry later, keep the hash.
export class BurnNotFoundError extends BurnRejectedError {
  override name = "BurnNotFoundError";
}

// Pure check of a mined transaction, so it can be tested without a network.
// Throws with a message the user can act on; returns the burner and the raw
// amount that actually left circulation according to the token's own events.
export function checkMonitoringBurn(input: {
  transaction: BurnTransaction;
  receipt: BurnReceipt;
  token: string;
  tag: Hex;
  minimum: bigint;
}) {
  const { transaction, receipt, token, tag, minimum } = input;
  if (transaction.chainId !== ELYSIUM_CHAIN_ID) throw new BurnRejectedError("The burn transaction is not an Elysium transaction");
  if (receipt.status !== "success") throw new BurnRejectedError("The burn transaction failed on-chain");
  if (!transaction.to || lower(transaction.to) !== lower(token)) {
    throw new BurnRejectedError("The transaction must call the official QSHIFT token directly");
  }

  const data = lower(transaction.input) as Hex;
  if (size(data) < 4 + 32 || lower(slice(data, -32)) !== lower(tag)) {
    throw new BurnRejectedError("This burn was made for a different vault");
  }
  const call = slice(data, 0, size(data) - 32);
  let decoded;
  try {
    decoded = decodeFunctionData({ abi: ERC20_ABI, data: call });
  } catch {
    throw new BurnRejectedError("The transaction is not a QSHIFT burn");
  }
  // Re-encoding must give back the exact bytes: no extra data hidden between
  // the call and the tag.
  if (decoded.functionName === "burn") {
    if (lower(encodeFunctionData({ abi: ERC20_ABI, functionName: "burn", args: decoded.args })) !== call) {
      throw new BurnRejectedError("The transaction is not a QSHIFT burn");
    }
  } else if (decoded.functionName === "transfer") {
    if (lower(decoded.args[0]) !== lower(DEAD_ADDRESS)) throw new BurnRejectedError("The transaction is not a QSHIFT burn");
    if (lower(encodeFunctionData({ abi: ERC20_ABI, functionName: "transfer", args: decoded.args })) !== call) {
      throw new BurnRejectedError("The transaction is not a QSHIFT burn");
    }
  } else {
    throw new BurnRejectedError("The transaction is not a QSHIFT burn");
  }

  // The call data says what was asked; the token's Transfer events say what
  // happened. Count only tokens that left the burner for the zero or dead
  // address, emitted by the official token itself.
  const transfers = parseEventLogs({ abi: ERC20_ABI, eventName: "Transfer", logs: receipt.logs as Log[], strict: true });
  let burned = 0n;
  for (const event of transfers) {
    if (lower(event.address) !== lower(token)) continue;
    if (lower(event.args.from) !== lower(transaction.from)) continue;
    const to = lower(event.args.to);
    if (to !== ZERO_ADDRESS && to !== lower(DEAD_ADDRESS)) continue;
    burned += event.args.value;
  }
  if (burned === 0n) throw new BurnRejectedError("No QSHIFT left the burner wallet in this transaction");
  if (burned < minimum) throw new BurnRejectedError("The burn is smaller than the amount required for monitoring");
  return { burner: lower(transaction.from) as Hex, rawAmount: burned };
}
