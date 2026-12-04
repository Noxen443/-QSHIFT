import { useState } from "react";
import { ExternalLink, LoaderCircle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { isAddress } from "viem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { sendEthereumVaultAction, sendSolanaVaultAction } from "@/lib/vaultTransactions";
import { useWallet } from "@/providers/wallet";
import { trpc } from "@/providers/trpc";

export type VaultView = {
  vaultAddress: string;
  ownerAddress: string;
  recoveryAddress: string;
  chain: "solana" | "ethereum";
  recoveryDelaySeconds: number;
  status: "active" | "recovery" | "closed";
};

export function RecoveryDialog({ vault, onClose }: { vault: VaultView | null; onClose: () => void }) {
  const wallet = useWallet();
  const config = trpc.qshift.deploymentStatus.useQuery();
  const sync = trpc.qshift.syncVault.useMutation();
  const utils = trpc.useUtils();
  const [secret, setSecret] = useState("");
  const [tokenList, setTokenList] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [hash, setHash] = useState("");

  async function act(action: "withdraw" | "requestRecovery" | "executeRecovery") {
    if (!vault || !wallet.address) return;
    if (!/^0x[a-fA-F0-9]{64}$/.test(secret)) return toast.error("Paste the complete recovery secret from your offline card");
    const tokens = tokenList.split(/[\s,]+/).map((token) => token.trim()).filter(Boolean);
    if (vault.chain === "ethereum" && tokens.some((token) => !isAddress(token))) {
      return toast.error("Enter valid ERC-20 contract addresses separated by commas");
    }
    const programId = config.data?.solanaProgramId ?? null;
    if (vault.chain === "solana" && !programId) {
      return toast.error("The Solana vault program is not configured yet. Try again once the deployment status is loaded.");
    }
    setBusy(action);
    try {
      const transactionHash = vault.chain === "ethereum"
        ? await sendEthereumVaultAction({ owner: wallet.address, vaultAddress: vault.vaultAddress, functionName: action, secret: secret as `0x${string}`, tokens: tokens as `0x${string}`[] })
        : await sendSolanaVaultAction({
            payer: wallet.address,
            vaultAddress: vault.vaultAddress,
            recoveryAddress: vault.recoveryAddress,
            programId: programId!,
            action: action === "requestRecovery" ? "request_recovery" : action === "executeRecovery" ? "execute_recovery" : "withdraw",
            secret: secret as `0x${string}`,
          });
      setHash(transactionHash);
      await sync.mutateAsync({ chain: vault.chain, vaultAddress: vault.vaultAddress });
      await Promise.all([utils.qshift.listVaults.invalidate(), utils.qshift.publicStats.invalidate()]);
      toast.success(action === "requestRecovery" ? "Recovery started on-chain" : "Vault transaction confirmed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Vault action failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={Boolean(vault)} onOpenChange={(open) => { if (!open && !busy) { onClose(); setSecret(""); setTokenList(""); setHash(""); } }}>
      <DialogContent className="border-white/10 bg-[#0b0f12] sm:max-w-xl">
        <DialogHeader><div className="section-label">[ VAULT ACCESS ]</div><DialogTitle className="font-display text-2xl">Use your recovery secret</DialogTitle><DialogDescription className="leading-relaxed text-muted-foreground">Your secret is used locally to build the transaction. Never paste it into Telegram or send it to support.</DialogDescription></DialogHeader>
        {vault && <div className="grid gap-5 pt-2">
          <div className="border border-white/10 p-4"><div className="data-label">Fixed destination</div><div className="mt-2 break-all font-mono text-sm">{vault.recoveryAddress}</div></div>
          <div><label htmlFor="vault-secret" className="data-label">Recovery secret</label><input id="vault-secret" type="password" className="field mt-3 font-mono text-sm" value={secret} onChange={(event) => setSecret(event.target.value)} placeholder="0x…" autoComplete="off" /></div>
          {vault.chain === "ethereum" && <div><label htmlFor="vault-tokens" className="data-label">ERC-20 contracts to sweep (optional)</label><textarea id="vault-tokens" className="field mt-3 min-h-20 font-mono text-xs" value={tokenList} onChange={(event) => setTokenList(event.target.value)} placeholder="0xTokenA, 0xTokenB" spellCheck={false} /><p className="mt-2 text-xs text-muted-foreground">Only tokens you list are swept. Native ETH is always included in the exit.</p></div>}
          <div className="flex gap-3 border border-destructive/30 bg-destructive/5 p-4 text-sm leading-relaxed text-muted-foreground"><ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />Verify the destination in your wallet. A completed exit closes the vault and sends its native balance to the fixed destination.{vault.chain === "solana" ? " This Solana release handles native SOL; SPL token recovery is not included." : " Listed ERC-20 tokens are also swept to the same destination."}</div>
          <Button disabled={Boolean(busy) || wallet.address?.toLowerCase() !== vault.ownerAddress.toLowerCase()} title={wallet.address?.toLowerCase() !== vault.ownerAddress.toLowerCase() ? "Connect the vault owner wallet for immediate withdrawal" : undefined} onClick={() => void act("withdraw")} className="min-h-12 bg-primary text-[#04110d]">{busy === "withdraw" ? <LoaderCircle className="size-4 animate-spin" /> : null} Close and withdraw now</Button>
          <div className="grid gap-3 sm:grid-cols-2"><Button disabled={Boolean(busy)} variant="outline" onClick={() => void act("requestRecovery")} className="min-h-12 border-white/15">{busy === "requestRecovery" ? <LoaderCircle className="size-4 animate-spin" /> : null} Start timed recovery</Button><Button disabled={Boolean(busy)} variant="outline" onClick={() => void act("executeRecovery")} className="min-h-12 border-white/15">{busy === "executeRecovery" ? <LoaderCircle className="size-4 animate-spin" /> : null} Complete delayed recovery</Button></div>
          <p className="text-xs leading-relaxed text-muted-foreground">Owner withdrawal requires the connected owner wallet. Timed recovery is permissionless after it is requested, but always uses the fixed destination.</p>
          {hash && <a href={vault.chain === "ethereum" ? `https://etherscan.io/tx/${hash}` : `https://solscan.io/tx/${hash}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-primary">View latest transaction <ExternalLink className="size-4" /></a>}
        </div>}
      </DialogContent>
    </Dialog>
  );
}
