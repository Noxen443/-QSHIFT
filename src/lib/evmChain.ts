import type { InjectedEthereum } from "@/types/window";

// One browser wallet (MetaMask, OKX, Rabby...) serves several EVM networks, and
// it sends a transaction on whatever network it is switched to at that moment.
// The app talks to two of them: Ethereum mainnet for vaults and Elysium for the
// QSHIFT burn. Every read or transaction therefore first moves the wallet to the
// right network and checks that it really got there: a vault deposit sent while
// the wallet is still on another network would go to an address that holds no
// QSHIFT contract on that network, and the funds would be lost.

export type AddEthereumChainParameter = {
  chainId: `0x${string}`;
  chainName: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
  rpcUrls: string[];
  blockExplorerUrls?: string[];
};

export function ethereumProvider(): InjectedEthereum {
  if (!window.ethereum) throw new Error("No EVM wallet detected. Install MetaMask or another compatible browser wallet.");
  return window.ethereum;
}

export function toHexChainId(chainId: number): `0x${string}` {
  return `0x${chainId.toString(16)}`;
}

async function currentChainId(provider: InjectedEthereum) {
  return Number.parseInt((await provider.request({ method: "eth_chainId" })) as string, 16);
}

// 4902 is the EIP-3326 code for "this wallet does not know that network yet".
// MetaMask Mobile nests the same code one level deeper.
function isUnknownChain(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const { code, data } = error as { code?: unknown; data?: { originalError?: { code?: unknown } } };
  return code === 4902 || data?.originalError?.code === 4902;
}

export async function ensureEvmChain(
  provider: InjectedEthereum,
  target: { chainId: number; label: string; addParams?: AddEthereumChainParameter },
) {
  if ((await currentChainId(provider)) === target.chainId) return;
  const chainId = toHexChainId(target.chainId);
  try {
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (error) {
    if (!target.addParams || !isUnknownChain(error)) {
      throw new Error(`Switch your wallet to ${target.label} to continue.`);
    }
    try {
      await provider.request({ method: "wallet_addEthereumChain", params: [target.addParams] });
    } catch {
      throw new Error(`Add ${target.label} to your wallet to continue. Some wallets cannot add new networks; MetaMask can.`);
    }
  }
  // Some wallets resolve the switch request before the switch lands, and the
  // user can also reject it in a way that still resolves. Trust only eth_chainId.
  if ((await currentChainId(provider)) !== target.chainId) {
    throw new Error(`Your wallet is not on ${target.label}. Switch networks in the wallet and try again.`);
  }
}

export const ETHEREUM_MAINNET = { chainId: 1, label: "Ethereum mainnet" } as const;

export function ensureEthereumMainnet(provider: InjectedEthereum) {
  return ensureEvmChain(provider, ETHEREUM_MAINNET);
}
