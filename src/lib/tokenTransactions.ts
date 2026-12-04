import { BaseError, createPublicClient, ExecutionRevertedError, formatUnits, http, parseUnits, type Hex } from "viem";
import { MONITORING_BURN_QSHIFT, type SupportedChain } from "@contracts/qshift";
import {
  elysium,
  ELYSIUM_CHAIN_ID,
  ELYSIUM_EXPLORER,
  ELYSIUM_PUBLIC_RPC,
  encodeMonitoringBurn,
  ERC20_ABI,
  monitoringBurnTag,
  type BurnMethod,
} from "@contracts/elysium";
import { ensureEthereumMainnet, ensureEvmChain, toHexChainId, walletForCustomNetwork } from "./evmChain";
import { shortAddress } from "./format";

const ELYSIUM_TARGET = {
  chainId: ELYSIUM_CHAIN_ID,
  label: "Elysium",
  addParams: {
    chainId: toHexChainId(ELYSIUM_CHAIN_ID),
    chainName: elysium.name,
    nativeCurrency: elysium.nativeCurrency,
    rpcUrls: [ELYSIUM_PUBLIC_RPC],
    blockExplorerUrls: [ELYSIUM_EXPLORER],
  },
};

let burnInFlight = false;

// Burns 1 QSHIFT on Elysium from the browser's EVM wallet (MetaMask first, see
// walletForCustomNetwork), naming the vault it pays for. Works the same for an
// Ethereum vault and a Solana vault: the burner does not have to be the owner,
// so a Phantom-owned vault is paid for from MetaMask.
//
// onSent runs as soon as the wallet returns the hash, before any waiting, so
// the caller can store it: if the page closes or the wait fails afterwards, the
// burn can still be registered. Reads and the wait go through Elysium's public
// RPC, not the wallet, so they keep working if the wallet changes network.
// Returns the hash of the mined burn (the replacement's, if it was sped up).
export async function burnQshiftForMonitoring(input: {
  token: string;
  vaultChain: SupportedChain;
  vaultAddress: string;
  onSent: (hash: Hex) => void;
}): Promise<Hex> {
  if (burnInFlight) throw new Error("Another QSHIFT burn is already waiting for your wallet");
  burnInFlight = true;
  try {
    const provider = await walletForCustomNetwork();
    const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
    const burner = accounts[0] as Hex | undefined;
    if (!burner) throw new Error("No EVM account was authorized for the QSHIFT burn");
    const token = input.token as Hex;
    const reader = createPublicClient({ chain: elysium, transport: http(ELYSIUM_PUBLIC_RPC, { timeout: 15_000 }) });

    const [decimals, balance, gas] = await Promise.all([
      reader.readContract({ address: token, abi: ERC20_ABI, functionName: "decimals" }),
      reader.readContract({ address: token, abi: ERC20_ABI, functionName: "balanceOf", args: [burner] }),
      reader.getBalance({ address: burner }),
    ]);
    const amount = parseUnits(MONITORING_BURN_QSHIFT, decimals);
    if (balance < amount) {
      throw new Error(`The wallet ${shortAddress(burner)} holds ${formatUnits(balance, decimals)} QSHIFT on Elysium; ${MONITORING_BURN_QSHIFT} QSHIFT is needed.`);
    }
    if (gas === 0n) throw new Error(`The wallet ${shortAddress(burner)} needs a little HYPE on Elysium to pay the network fee.`);

    const tag = monitoringBurnTag(input.vaultChain, input.vaultAddress);
    // Prefer a real burn (supply goes down). Only a token that rejects burn()
    // falls back to the dead address; a network error stops here instead.
    let method: BurnMethod = "burn";
    try {
      await reader.call({ account: burner, to: token, data: encodeMonitoringBurn({ method: "burn", amount, tag }) });
    } catch (error) {
      const reverted = error instanceof BaseError && Boolean(error.walk((cause) => cause instanceof ExecutionRevertedError));
      if (!reverted) throw new Error("Elysium could not be reached to prepare the burn. Try again shortly.");
      method = "transfer";
    }

    await ensureEvmChain(provider, ELYSIUM_TARGET);
    let hash = (await provider.request({
      method: "eth_sendTransaction",
      params: [{
        from: burner,
        to: token,
        data: encodeMonitoringBurn({ method, amount, tag }),
        chainId: toHexChainId(ELYSIUM_CHAIN_ID),
      }],
    })) as Hex;
    input.onSent(hash);
    // Leave the wallet on Ethereum mainnet, where vault actions run. They check
    // the network again on their own, so this is not awaited.
    void ensureEthereumMainnet(provider).catch(() => undefined);

    let cancelled = false;
    const receipt = await reader.waitForTransactionReceipt({
      hash,
      timeout: 120_000,
      onReplaced: (replacement) => {
        if (replacement.reason === "cancelled") cancelled = true;
        hash = replacement.transaction.hash;
        input.onSent(hash);
      },
    });
    if (cancelled) throw new Error("The QSHIFT burn was cancelled in the wallet");
    if (receipt.status !== "success") throw new Error("The QSHIFT burn transaction failed on Elysium");
    return receipt.transactionHash;
  } finally {
    burnInFlight = false;
  }
}
