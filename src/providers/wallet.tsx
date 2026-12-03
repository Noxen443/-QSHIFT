import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { SupportedChain } from "@contracts/qshift";
import type { InjectedSolana } from "@/types/window";

type WalletContextValue = {
  chain: SupportedChain | null;
  address: string | null;
  connecting: boolean;
  connect: (chain: SupportedChain) => Promise<void>;
  disconnect: () => Promise<void>;
  setChain: (chain: SupportedChain) => void;
  signMessage: (message: string) => Promise<string>;
};

const WalletContext = createContext<WalletContextValue | null>(null);

function solanaProvider(): InjectedSolana | undefined {
  return window.phantom?.solana ?? window.solana;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [chain, setChainState] = useState<SupportedChain | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const connect = useCallback(async (nextChain: SupportedChain) => {
    setConnecting(true);
    try {
      if (nextChain === "ethereum") {
        if (!window.ethereum) throw new Error("No Ethereum wallet detected. Install a compatible browser wallet.");
        const accounts = (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
        if (!accounts[0]) throw new Error("No Ethereum account was authorized");
        await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x1" }] });
        setAddress(accounts[0]);
      } else {
        const provider = solanaProvider();
        if (!provider) throw new Error("No Solana wallet detected. Install a compatible browser wallet.");
        const result = await provider.connect();
        setAddress(result.publicKey.toBase58());
      }
      setChainState(nextChain);
      toast.success(`${nextChain === "ethereum" ? "Ethereum" : "Solana"} wallet connected`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Wallet connection failed");
      throw error;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    if (chain === "solana") await solanaProvider()?.disconnect();
    setAddress(null);
    setChainState(null);
  }, [chain]);

  const setChain = useCallback((nextChain: SupportedChain) => {
    if (nextChain !== chain) {
      setChainState(nextChain);
      setAddress(null);
    }
  }, [chain]);

  const signMessage = useCallback(async (message: string) => {
    if (!chain || !address) throw new Error("Connect a wallet first");
    if (chain === "ethereum") {
      if (!window.ethereum) throw new Error("Ethereum wallet unavailable");
      return (await window.ethereum.request({
        method: "personal_sign",
        params: [message, address],
      })) as string;
    }
    const provider = solanaProvider();
    if (!provider?.signMessage) throw new Error("This Solana wallet does not support message signing");
    const signed = await provider.signMessage(new TextEncoder().encode(message));
    const signature = signed instanceof Uint8Array ? signed : signed.signature;
    return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }, [address, chain]);

  useEffect(() => {
    const ethereum = window.ethereum;
    const onAccounts = (accounts: unknown) => {
      const values = accounts as string[];
      if (chain === "ethereum") setAddress(values[0] ?? null);
    };
    ethereum?.on?.("accountsChanged", onAccounts);
    return () => ethereum?.removeListener?.("accountsChanged", onAccounts);
  }, [chain]);

  const value = useMemo(() => ({ chain, address, connecting, connect, disconnect, setChain, signMessage }), [chain, address, connecting, connect, disconnect, setChain, signMessage]);
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider");
  return context;
}
