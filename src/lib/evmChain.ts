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

type AnnouncedWallet = { info?: { rdns?: string }; provider?: InjectedEthereum };

const isPhantom = (wallet: AnnouncedWallet) =>
  Boolean(wallet.provider?.isPhantom) || (wallet.info?.rdns ?? "").startsWith("app.phantom");

// The wallet for a network the user may not have yet, such as Elysium. When
// several wallets are installed, the one in window.ethereum is often Phantom,
// which cannot add custom networks. Every modern wallet also announces itself
// through EIP-6963, so ask them all and prefer MetaMask, then any other wallet
// that is not Phantom.
export async function walletForCustomNetwork(): Promise<InjectedEthereum> {
  const announced: AnnouncedWallet[] = [];
  const onAnnounce = (event: Event) => announced.push((event as CustomEvent<AnnouncedWallet>).detail ?? {});
  window.addEventListener("eip6963:announceProvider", onAnnounce);
  window.dispatchEvent(new Event("eip6963:requestProvider"));
  await new Promise((resolve) => setTimeout(resolve, 200));
  window.removeEventListener("eip6963:announceProvider", onAnnounce);

  const usable = announced.filter((wallet) => wallet.provider && !isPhantom(wallet));
  const chosen = usable.find((wallet) => wallet.info?.rdns === "io.metamask") ?? usable[0];
  if (chosen?.provider) return chosen.provider;
  if (window.ethereum && !window.ethereum.isPhantom) return window.ethereum;
  throw new Error("Burning QSHIFT needs MetaMask or another EVM wallet that can add the Elysium network. Phantom cannot add it.");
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
