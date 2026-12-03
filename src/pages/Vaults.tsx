import { useState } from "react";
import { ExternalLink, Plus, RefreshCw, Vault as VaultIcon, Wallet } from "lucide-react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { CreateVaultDialog } from "@/components/CreateVaultDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { RecoveryDialog, type VaultView } from "@/components/RecoveryDialog";
import { WalletButton } from "@/components/WalletButton";
import { Button } from "@/components/ui/button";
import { formatDate, formatDelay } from "@/lib/format";
import { useWallet } from "@/providers/wallet";
import { trpc } from "@/providers/trpc";

export default function Vaults() {
  const wallet = useWallet();
  const [params, setParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(params.get("new") === "1");
  const [selected, setSelected] = useState<VaultView | null>(null);
  const enabled = Boolean(wallet.address && wallet.chain);
  const vaults = trpc.qshift.listVaults.useQuery(
    { chain: wallet.chain ?? "solana", address: wallet.address ?? "11111111111111111111111111111111" },
    { enabled, refetchOnWindowFocus: false },
  );
  const sync = trpc.qshift.syncVault.useMutation();

  function closeCreate() {
    setCreateOpen(false);
    if (params.has("new")) setParams({}, { replace: true });
  }

  async function syncVault(vault: VaultView) {
    try {
      const result = await sync.mutateAsync({ chain: vault.chain, vaultAddress: vault.vaultAddress });
      await vaults.refetch();
      toast.success(`On-chain status: ${result.status}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not synchronize vault");
    }
  }

  if (!enabled) {
    return <><PageHeader eyebrow="Vaults" title="Your escape routes" description="Create and manage non-custodial vaults with an independent recovery path." /><EmptyState icon={Wallet} title="Connect to view your vaults" description="Vaults are filtered by the wallet you connect. Public chain data remains readable without a signature." action={<WalletButton />} /></>;
  }

  return (
    <>
      <PageHeader eyebrow={`${wallet.chain} vaults`} title="Your escape routes" description="Only successfully confirmed transactions appear here. Recovery secrets are never stored by QSHIFT." action={<Button onClick={() => setCreateOpen(true)} className="min-h-12 bg-primary text-[#04110d] hover:bg-primary/85"><Plus className="size-4" /> New vault</Button>} />
      {vaults.isLoading && <div className="grid min-h-64 place-items-center border border-white/10"><RefreshCw className="size-5 animate-spin text-primary" /></div>}
      {vaults.isError && <div role="alert" className="border border-destructive/40 bg-destructive/5 p-5">Vault registry unavailable. <button onClick={() => void vaults.refetch()} className="min-h-11 cursor-pointer text-primary underline">Try again</button></div>}
      {vaults.data?.length === 0 && <EmptyState icon={VaultIcon} title="No confirmed vaults yet" description="Create your first escape vault on the connected network. The creation flow will not request a signature until the deployment is configured and your offline recovery card is ready." action={<Button onClick={() => setCreateOpen(true)} className="min-h-12 bg-primary text-[#04110d]"><Plus className="size-4" /> Create vault</Button>} />}
      {vaults.data && vaults.data.length > 0 && (
        <div className="border-t border-white/10">
          {vaults.data.map((vault) => {
            const view: VaultView = { vaultAddress: vault.vaultAddress, ownerAddress: vault.ownerAddress, recoveryAddress: vault.recoveryAddress, chain: vault.chain, recoveryDelaySeconds: vault.recoveryDelaySeconds, status: vault.status };
            return (
              <article key={vault.vaultAddress} className="grid gap-5 border-b border-white/10 py-6 xl:grid-cols-[1.2fr_1fr_0.7fr_auto] xl:items-center">
                <div><div className="data-label">Vault</div><div className="mt-2 flex items-center gap-3"><span className="size-2 rounded-full bg-primary" /><span className="break-all font-mono text-sm">{vault.vaultAddress}</span></div><div className="mt-2 text-xs text-muted-foreground">Created {formatDate(vault.createdAt)}</div></div>
                <div><div className="data-label">Recovery destination</div><div className="mt-2 break-all font-mono text-sm text-muted-foreground">{vault.recoveryAddress}</div></div>
                <div><div className="data-label">Status / delay</div><div className="mt-2 capitalize">{vault.status}</div><div className="mt-1 text-sm text-muted-foreground">{formatDelay(vault.recoveryDelaySeconds)}</div></div>
                <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void syncVault(view)} disabled={sync.isPending} className="min-h-11 border-white/15" aria-label="Synchronize vault"><RefreshCw className={sync.isPending ? "size-4 animate-spin" : "size-4"} /> Sync</Button><Button onClick={() => setSelected(view)} className="min-h-11 bg-primary text-[#04110d]">Access vault</Button><a href={vault.chain === "ethereum" ? `https://etherscan.io/address/${vault.vaultAddress}` : `https://solscan.io/account/${vault.vaultAddress}`} target="_blank" rel="noreferrer" aria-label="View vault on explorer" className="inline-flex size-11 items-center justify-center border border-white/15 text-muted-foreground hover:border-primary/40 hover:text-primary"><ExternalLink className="size-4" /></a></div>
              </article>
            );
          })}
        </div>
      )}
      <CreateVaultDialog open={createOpen} onOpenChange={(open) => open ? setCreateOpen(true) : closeCreate()} />
      <RecoveryDialog vault={selected} onClose={() => setSelected(null)} />
    </>
  );
}
