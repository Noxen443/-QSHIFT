import { useState } from "react";
import { useNavigate } from "react-router";
import { ChevronDown, Copy, LogOut, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useWallet } from "@/providers/wallet";
import { shortAddress } from "@/lib/format";

export function WalletButton() {
  const { address, chain, connecting, connect, disconnect } = useWallet();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  async function handleConnect(nextChain: "solana" | "ethereum") {
    try {
      await connect(nextChain);
      setOpen(false);
      navigate("/app");
    } catch {
      // The provider surfaces the specific connection error.
    }
  }

  if (address && chain) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="min-h-11 gap-2 border-white/15 bg-white/[0.03] text-foreground hover:border-primary/50 hover:bg-primary/5">
            <span className="size-1.5 rounded-full bg-primary" />
            {shortAddress(address)}
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 border-white/10 bg-[#0d1114]">
          <div className="px-2 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{chain} mainnet</div>
          <DropdownMenuItem className="min-h-11 cursor-pointer" onClick={() => { void navigator.clipboard.writeText(address); toast.success("Address copied"); }}>
            <Copy className="size-4" /> Copy address
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11 cursor-pointer" onClick={() => { void disconnect(); toast.success("Wallet disconnected"); }}>
            <LogOut className="size-4" /> Disconnect
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} className="min-h-11 gap-2 bg-primary font-medium text-[#04110d] hover:bg-primary/85">
        <Wallet className="size-4" /> Connect wallet
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-white/10 bg-[#0b0f12] sm:max-w-md">
          <DialogHeader>
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">Your keys stay yours</div>
            <DialogTitle className="font-display text-2xl">Choose your network</DialogTitle>
            <DialogDescription className="leading-relaxed text-muted-foreground">
              Connect a browser wallet on mainnet. QSHIFT never receives your seed phrase or recovery secret.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 pt-3">
            {(["solana", "ethereum"] as const).map((network) => (
              <button
                key={network}
                type="button"
                disabled={connecting}
                onClick={() => void handleConnect(network)}
                className="flex min-h-16 cursor-pointer items-center justify-between border border-white/10 bg-white/[0.02] px-4 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-50"
              >
                <span>
                  <span className="block font-display text-base font-medium capitalize">{network}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{network === "solana" ? "SOL and supported assets" : "ETH and supported assets"}</span>
                </span>
                <span className="font-mono text-xs text-primary">{connecting ? "CONNECTING" : "CONNECT"}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
