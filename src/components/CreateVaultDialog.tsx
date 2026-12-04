import { useEffect, useState } from "react";
import { ArrowRight, Check, Download, ExternalLink, LoaderCircle, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useWallet } from "@/providers/wallet";
import { trpc } from "@/providers/trpc";
import { downloadRecoveryCard, validChainAddress, type RecoveryMaterial } from "@/lib/recovery";
import { createEthereumVault, createSolanaVault, prepareVault, VaultTransactionRevertedError } from "@/lib/vaultTransactions";
import { formatDelay, shortAddress } from "@/lib/format";

export function CreateVaultDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const wallet = useWallet();
  const config = trpc.qshift.deploymentStatus.useQuery();
  const register = trpc.qshift.registerVault.useMutation();
  const utils = trpc.useUtils();
  const [step, setStep] = useState<"details" | "backup" | "done">("details");
  const [recoveryAddress, setRecoveryAddress] = useState("");
  const [delaySeconds, setDelaySeconds] = useState(86400);
  const [amount, setAmount] = useState("0");
  const [material, setMaterial] = useState<RecoveryMaterial | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [txHash, setTxHash] = useState("");

  const chain = wallet.chain;
  const deploymentReady = chain === "ethereum" ? config.data?.ethereumVaults : config.data?.solanaVaults;

  useEffect(() => {
    if (!open) {
      setStep("details");
      setMaterial(null);
      setDownloaded(false);
      setConfirmed(false);
      setBusy(false);
      setTxHash("");
    }
  }, [open]);

  async function prepare(event: React.FormEvent) {
    event.preventDefault();
    if (!wallet.address || !chain) return toast.error("Connect a wallet first");
    const cleanRecovery = recoveryAddress.trim();
    if (!validChainAddress(chain, cleanRecovery)) return toast.error("Enter a valid recovery address on the selected network");
    if (cleanRecovery.toLowerCase() === wallet.address.toLowerCase()) return toast.error("Use a separate recovery destination, not the same wallet");
    if (!Number.isFinite(Number(amount)) || Number(amount) < 0) return toast.error("Enter a valid initial deposit");
    setBusy(true);
    try {
      const nextMaterial = await prepareVault({ chain, owner: wallet.address, recoveryAddress: cleanRecovery, delaySeconds, config: config.data! });
      setMaterial(nextMaterial);
      setStep("backup");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not prepare the vault");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!material || !chain) return;
    downloadRecoveryCard(material, chain, recoveryAddress.trim());
    setDownloaded(true);
    toast.success("Recovery card downloaded. Store it offline.");
  }

  async function create() {
    if (!material || !wallet.address || !chain || !config.data) return;
    setBusy(true);
    try {
      const hash = txHash || (chain === "ethereum"
        ? await createEthereumVault({ owner: wallet.address, recoveryAddress: recoveryAddress.trim(), delaySeconds, material, amount, factoryAddress: config.data.ethereumFactoryAddress!, onSent: setTxHash })
        : await createSolanaVault({ owner: wallet.address, recoveryAddress: recoveryAddress.trim(), delaySeconds, material, amount, programId: config.data.solanaProgramId!, onSent: setTxHash }));
      setTxHash(hash);
      await register.mutateAsync({
        chain,
        ownerAddress: wallet.address,
        recoveryAddress: recoveryAddress.trim(),
        vaultAddress: material.vaultAddress,
        commitmentHash: material.commitment,
        vaultSalt: material.salt,
        recoveryDelaySeconds: delaySeconds,
        activationTxHash: hash,
      });
      await Promise.all([utils.qshift.listVaults.invalidate(), utils.qshift.publicStats.invalidate(), utils.qshift.scanWallet.invalidate()]);
      setStep("done");
      toast.success("Vault confirmed on-chain");
    } catch (error) {
      if (error instanceof VaultTransactionRevertedError) setTxHash("");
      toast.error(error instanceof Error ? error.message : "Vault creation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={busy ? () => undefined : onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto border-white/10 bg-[#0b0f12] sm:max-w-2xl">
        <DialogHeader>
          <div className="section-label">[ NEW ESCAPE VAULT ]</div>
          <DialogTitle className="font-display text-3xl tracking-[-0.04em]">{step === "details" ? "Define your exit plan" : step === "backup" ? "Secure your recovery card" : "Vault confirmed"}</DialogTitle>
          <DialogDescription className="leading-relaxed text-muted-foreground">{step === "details" ? "Choose a separate destination and a recovery delay. Verify both before signing." : step === "backup" ? "This is your only chance to export the secret from this session. QSHIFT never receives it." : "The transaction was verified and the vault is now visible in your console."}</DialogDescription>
        </DialogHeader>

        {step === "details" && (
          <form onSubmit={prepare} className="grid gap-5 pt-3">
            <div className="grid grid-cols-2 gap-3 border-y border-white/10 py-4 text-sm"><div><div className="data-label">Network</div><div className="mt-2 capitalize">{chain}</div></div><div><div className="data-label">Owner</div><div className="mt-2 font-mono">{wallet.address ? shortAddress(wallet.address) : "Not connected"}</div></div></div>
            <div><label htmlFor="recovery-address" className="data-label">Recovery destination</label><input id="recovery-address" className="field mt-3 font-mono text-sm" value={recoveryAddress} onChange={(event) => setRecoveryAddress(event.target.value)} placeholder={chain === "ethereum" ? "0x…" : "Solana address"} spellCheck={false} /></div>
            <div className="grid gap-5 sm:grid-cols-2"><div><label htmlFor="recovery-delay" className="data-label">Recovery delay</label><select id="recovery-delay" className="field mt-3" value={delaySeconds} onChange={(event) => setDelaySeconds(Number(event.target.value))}><option value={3600}>1 hour</option><option value={86400}>24 hours</option><option value={604800}>7 days</option><option value={2592000}>30 days</option></select></div><div><label htmlFor="initial-deposit" className="data-label">Initial deposit ({chain === "ethereum" ? "ETH" : "SOL"})</label><input id="initial-deposit" className="field mt-3" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></div></div>
            <div className="flex gap-3 border border-white/10 bg-white/[0.02] p-4 text-sm leading-relaxed text-muted-foreground"><ShieldAlert className="mt-0.5 size-5 shrink-0 text-primary" /><span>The destination should be independently secured. Sending funds to an old or vulnerable wallet only moves the risk.</span></div>
            {!deploymentReady && <div role="status" className="border border-destructive/40 bg-destructive/5 p-4 text-sm leading-relaxed">The {chain} vault deployment address is not configured yet. No transaction will be requested until it is available.</div>}
            <Button type="submit" disabled={busy || !deploymentReady || !wallet.address} className="min-h-12 bg-primary text-[#04110d] hover:bg-primary/85">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />} Prepare recovery material</Button>
          </form>
        )}

        {step === "backup" && material && chain && (
          <div className="grid gap-5 pt-3">
            <div className="grid gap-4 border-y border-white/10 py-5 text-sm"><div><div className="data-label">Future vault</div><div className="mt-2 break-all font-mono">{material.vaultAddress}</div></div><div><div className="data-label">Recovery destination</div><div className="mt-2 break-all font-mono">{recoveryAddress}</div></div><div><div className="data-label">Delay</div><div className="mt-2">{formatDelay(delaySeconds)}</div></div></div>
            <Button onClick={download} variant="outline" className="min-h-12 border-primary/40 text-primary"><Download className="size-4" /> Download offline recovery card</Button>
            <label className="flex min-h-14 cursor-pointer items-start gap-3 border border-white/10 p-4 text-sm leading-relaxed"><input type="checkbox" className="mt-1 size-4 accent-[#00d9a3]" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>I stored the card offline and understand that if I lose this secret nobody, including me with the owner wallet or QSHIFT, can ever move the funds in this vault. The contracts are not independently audited; I am depositing only what I can afford to lose.</span></label>
            <Button onClick={() => void create()} disabled={!downloaded || !confirmed || busy} className="min-h-12 bg-primary text-[#04110d] hover:bg-primary/85">{busy ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />} Sign and create vault</Button>
          </div>
        )}

        {step === "done" && material && chain && <div className="grid gap-5 pt-3"><div className="border border-primary/30 bg-primary/5 p-5"><div className="data-label">Vault address</div><div className="mt-2 break-all font-mono text-primary">{material.vaultAddress}</div></div><a href={chain === "ethereum" ? `https://etherscan.io/tx/${txHash}` : `https://solscan.io/tx/${txHash}`} target="_blank" rel="noreferrer" className="btn-secondary">View confirmed transaction <ExternalLink className="size-4" /></a><Button onClick={() => onOpenChange(false)} className="min-h-12 bg-primary text-[#04110d]">Return to vaults</Button></div>}
      </DialogContent>
    </Dialog>
  );
}
