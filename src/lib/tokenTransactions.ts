import { createPublicClient, custom, formatUnits, parseUnits, type Hex } from "viem";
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
import { ensureEthereumMainnet, ensureEvmChain, ethereumProvider, toHexChainId } from "./evmChain";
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

// Burns 1 QSHIFT on Elysium from the browser's EVM wallet, naming the vault it
// pays for. Works the same for an Ethereum vault (the owner's own MetaMask) and
// a Solana vault (any MetaMask that holds QSHIFT; Phantom stays the owner).
// Returns the Elysium transaction hash once the transaction is mined.
export async function burnQshiftForMonitoring(input: {
  token: string;
  vaultChain: SupportedChain;
  vaultAddress: string;
}): Promise<Hex> {
  const provider = ethereumProvider();
  const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
  const burner = accounts[0] as Hex | undefined;
  if (!burner) throw new Error("No EVM account was authorized for the QSHIFT burn");
  const token = input.token as Hex;

  await ensureEvmChain(provider, ELYSIUM_TARGET);
  try {
    const client = createPublicClient({ chain: elysium, transport: custom(provider) });
    const [decimals, balance, gas] = await Promise.all([
      client.readContract({ address: token, abi: ERC20_ABI, functionName: "decimals" }),
      client.readContract({ address: token, abi: ERC20_ABI, functionName: "balanceOf", args: [burner] }),
      client.getBalance({ address: burner }),
    ]);
    const amount = parseUnits(MONITORING_BURN_QSHIFT, decimals);
    if (balance < amount) {
      throw new Error(`The wallet ${shortAddress(burner)} holds ${formatUnits(balance, decimals)} QSHIFT on Elysium; ${MONITORING_BURN_QSHIFT} QSHIFT is needed.`);
    }
    if (gas === 0n) throw new Error(`The wallet ${shortAddress(burner)} needs a little HYPE on Elysium to pay the network fee.`);

    const tag = monitoringBurnTag(input.vaultChain, input.vaultAddress);
    // Prefer a real burn (supply goes down). A token without a burn function
    // reverts this simulation, and the tokens go to the dead address instead.
    let method: BurnMethod = "burn";
    try {
      await client.call({ account: burner, to: token, data: encodeMonitoringBurn({ method: "burn", amount, tag }) });
    } catch {
      method = "transfer";
    }
    const hash = (await provider.request({
      method: "eth_sendTransaction",
      params: [{
        from: burner,
        to: token,
        data: encodeMonitoringBurn({ method, amount, tag }),
        chainId: toHexChainId(ELYSIUM_CHAIN_ID),
      }],
    })) as Hex;
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error("The QSHIFT burn transaction failed on Elysium");
    return hash;
  } finally {
    // Leave the wallet on Ethereum mainnet, where the vault actions run. Those
    // actions check the network again on their own, so a refusal here is safe.
    await ensureEthereumMainnet(provider).catch(() => undefined);
  }
}
