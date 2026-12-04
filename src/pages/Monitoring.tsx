import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, AlertTriangle, Bell, CheckCircle2, Clock3, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { TelegramAlerts } from "@/components/TelegramAlerts";
import { WalletButton } from "@/components/WalletButton";
import { Button } from "@/components/ui/button";
import { formatDate, shortAddress } from "@/lib/format";
import { burnQshiftForMonitoring } from "@/lib/tokenTransactions";
import { trpc } from "@/providers/trpc";
import { useWallet } from "@/providers/wallet";

// Burn hashes are kept in localStorage from the moment the wallet returns them
// until the server has the credit, so a closed tab or a failed wait never
// costs a second burn. Keyed by chain and vault.
const BURN_STORE = "qshift:pending-burns";
const EVM_TX_HASH = /^0x[0-9a-fA-F]{64}$/;

function loadBurnCache(): Record<string, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(BURN_STORE) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === "string" && EVM_TX_HASH.test(entry[1])));
  } catch {
    return {};
  }
}

function saveBurnCache(cache: Record<string, string>) {
  try {
    localStorage.setItem(BURN_STORE, JSON.stringify(cache));
  } catch {
    // Storage can be full or disabled; the in-memory copy still works this session.
  }
}

function trpcCode(error: unknown) {
  return (error as { data?: { code?: string } } | null)?.data?.code;
}

export default function Monitoring() {
  const wallet = useWallet();
  const enabled = Boolean(wallet.address && wallet.chain);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  // One activation at a time: two parallel flows would fight over the wallet's
  // network and could each start a burn.
  const [pendingVault, setPendingVault] = useState<string | null>(null);
  const [burnCache, setBurnCacheState] = useState<Record<string, string>>(loadBurnCache);
  const [manualHash, setManualHash] = useState<Record<string, string>>({});
  const queryInput = { chain: wallet.chain ?? "solana", address: wallet.address ?? "11111111111111111111111111111111" };
  const status = trpc.qshift.deploymentStatus.useQuery();
  const vaults = trpc.qshift.listVaults.useQuery(queryInput, { enabled, refetchOnWindowFocus: false });
  const alerts = trpc.qshift.listAlerts.useQuery(queryInput, { enabled, refetchOnWindowFocus: false });
  const credits = trpc.qshift.listMonitoringCredits.useQuery(queryInput, { enabled, refetchOnWindowFocus: false });
  const requestChallenge = trpc.qshift.requestChallenge.useMutation();
  const recordBurn = trpc.qshift.recordBurn.useMutation();
  const setMonitoring = trpc.qshift.setMonitoring.useMutation();
  const syncMonitored = trpc.qshift.syncMonitored.useMutation();

  const runChecks = useCallback(async (announce = true) => {
    if (!wallet.chain || !wallet.address) return;
    try {
      const result = await syncMonitored.mutateAsync({ chain: wallet.chain, address: wallet.address });
      setLastChecked(result.checkedAt);
      await Promise.all([vaults.refetch(), alerts.refetch()]);
      if (announce) toast.success(`${result.checked} monitored vault${result.checked === 1 ? "" : "s"} checked on-chain`);
    } catch (error) {
      if (announce) toast.error(error instanceof Error ? error.message : "Monitoring check failed");
    }
  }, [alerts, syncMonitored, vaults, wallet.address, wallet.chain]);

  // The interval reads the latest runChecks through a ref. runChecks closes over
  // query/mutation objects that change identity on every render, so depending on
  // it directly tore the interval down and recreated it on each render, which
  // kept pushing the "every 60 seconds" check further away.
  const latestRunChecks = useRef(runChecks);
  useEffect(() => {
    latestRunChecks.current = runChecks;
  }, [runChecks]);

  const hasMonitoredVault = Boolean(vaults.data?.some((vault) => vault.monitoringEnabled && vault.status !== "closed"));
  useEffect(() => {
    if (!enabled || !hasMonitoredVault) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void latestRunChecks.current(false);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [enabled, hasMonitoredVault]);

  const cacheKey = (vaultAddress: string) => `${wallet.chain}:${vaultAddress}`;

  function rememberBurn(vaultAddress: string, hash: string | null) {
    setBurnCacheState((current) => {
      const next = { ...current };
      if (hash) next[cacheKey(vaultAddress)] = hash;
      else delete next[cacheKey(vaultAddress)];
      saveBurnCache(next);
      return next;
    });
  }

  function savedCredit(vaultAddress: string) {
    return credits.data?.find((event) => event.vaultAddress === vaultAddress
      && (event.status === "burned" || event.status === "recorded")
      && EVM_TX_HASH.test(event.paymentTxHash));
  }

  // Registers a burn with the server. Returns true when the credit is
  // spendable now, false when it waits for Elysium finality.
  async function registerBurn(vaultAddress: string, txHash: string) {
    if (!wallet.chain || !wallet.address) return false;
    try {
      const recorded = await recordBurn.mutateAsync({ chain: wallet.chain, address: wallet.address, vaultAddress, txHash });
      rememberBurn(vaultAddress, null);
      await credits.refetch();
      if (recorded.status === "recorded") {
        toast.info("Burn verified and saved. Elysium makes it final within about 15 minutes; then press the button again. No new burn is needed.");
        return false;
      }
      return true;
    } catch (error) {
      // A burn that can never qualify is forgotten; anything else is kept so
      // the next click retries the same transaction instead of burning again.
      if (trpcCode(error) === "UNPROCESSABLE_CONTENT" || trpcCode(error) === "CONFLICT") rememberBurn(vaultAddress, null);
      throw error;
    }
  }

  async function toggleMonitoring(vaultAddress: string, nextEnabled: boolean) {
    if (!wallet.chain || !wallet.address || pendingVault) return;
    setPendingVault(vaultAddress);
    try {
      const input = { chain: wallet.chain, address: wallet.address, vaultAddress, enabled: nextEnabled };
      let burnTxHash: string | undefined;
      if (nextEnabled) {
        // Burn first, sign second: the burn waits for Elysium to mine it, and
        // the owner's signature must reach the server within five minutes.
        const token = status.data?.qshiftTokenAddress;
        if (!token) throw new Error("The official QSHIFT token is not configured yet");
        if (!credits.isSuccess) throw new Error("Your monitoring credits are still loading. Try again in a moment.");
        burnTxHash = savedCredit(vaultAddress)?.paymentTxHash ?? burnCache[cacheKey(vaultAddress)];
        if (!burnTxHash) {
          burnTxHash = await burnQshiftForMonitoring({
            token,
            vaultChain: wallet.chain,
            vaultAddress,
            onSent: (hash) => rememberBurn(vaultAddress, hash),
          });
          rememberBurn(vaultAddress, burnTxHash);
        }
        if (!(await registerBurn(vaultAddress, burnTxHash))) return;
      }
      const challenge = await requestChallenge.mutateAsync(input);
      const signature = await wallet.signMessage(challenge.message);
      await setMonitoring.mutateAsync({ ...input, nonce: challenge.nonce, signature, burnTxHash });
      await Promise.all([vaults.refetch(), alerts.refetch(), credits.refetch()]);
      toast.success(nextEnabled ? "Monitoring enabled" : "Monitoring disabled");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Monitoring authorization failed");
    } finally {
      setPendingVault(null);
    }
  }

  // For a burn the page lost track of (another device, cleared storage): the
  // hash is in the wallet's activity list and on the Elysium explorer.
  async function registerExistingBurn(vaultAddress: string) {
    const txHash = (manualHash[vaultAddress] ?? "").trim();
    if (!EVM_TX_HASH.test(txHash)) return toast.error("Paste the Elysium transaction hash: 0x followed by 64 characters");
    if (pendingVault) return;
    setPendingVault(vaultAddress);
    try {
      if (await registerBurn(vaultAddress, txHash)) toast.success("Burn credit verified. Press the enable button to use it.");
      setManualHash((current) => ({ ...current, [vaultAddress]: "" }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The burn could not be registered");
    } finally {
      setPendingVault(null);
    }
  }

  function hasSavedBurn(vaultAddress: string) {
    return Boolean(burnCache[cacheKey(vaultAddress)] || savedCredit(vaultAddress));
  }

  function creditLabel(vaultAddress: string) {
    const credit = savedCredit(vaultAddress);
    if (credit?.status === "burned") return "Verified burn credit ready to use";
    if (credit?.status === "recorded") return "Burn saved · waiting for Elysium finality (up to ~15 min), then press again";
    if (burnCache[cacheKey(vaultAddress)]) return "Burn sent · press again to register it";
    return "Activation burns 1 QSHIFT on Elysium · emergencies remain free";
  }

  if (!enabled) {
    return <><PageHeader eyebrow="Monitoring" title="Watch the recovery path" description="Monitoring is activated by burning 1 QSHIFT on Elysium and confirmed with the vault owner's signature. Emergency access never requires QSHIFT." /><EmptyState icon={Wallet} title="Connect your wallet" description="Only the wallet that owns a confirmed vault can enable or disable its monitoring." action={<WalletButton />} /></>;
  }

  const activeVaults = vaults.data?.filter((vault) => vault.status !== "closed") ?? [];
  const monitoredCount = activeVaults.filter((vault) => vault.monitoringEnabled).length;

  return (
    <>
      <PageHeader
        eyebrow="In-app monitoring"
        title="Watch the recovery path"
        description={status.data?.serverMonitoring
          ? "The QSHIFT server checks monitored vaults on-chain every few minutes, and this page checks again every 60 seconds while it is open. Alerts are best effort and can be delayed."
          : "Checks run when you request them and every 60 seconds while this page is open. This is not a continuously running third-party watchtower."}
        action={<Button onClick={() => void runChecks()} disabled={syncMonitored.isPending || monitoredCount === 0} variant="outline" className="min-h-12 border-white/15"><RefreshCw className={syncMonitored.isPending ? "size-4 animate-spin" : "size-4"} /> Check now</Button>}
      />

      <div className="grid border-y border-white/10 sm:grid-cols-3">
        <div className="border-b border-white/10 p-5 sm:border-b-0 sm:border-r"><div className="data-label">Eligible vaults</div><div className="mt-3 font-display text-3xl">{activeVaults.length}</div></div>
        <div className="border-b border-white/10 p-5 sm:border-b-0 sm:border-r"><div className="data-label">Monitoring active</div><div className="mt-3 font-display text-3xl text-primary">{monitoredCount}</div></div>
        <div className="p-5"><div className="data-label">Last completed check</div><div className="mt-3 flex items-center gap-2 text-sm"><Clock3 className="size-4 text-muted-foreground" />{lastChecked ? formatDate(lastChecked) : "Not checked this session"}</div></div>
      </div>

      <section className="mt-10" aria-labelledby="monitoring-vaults">
        <div className="mb-5 flex items-center gap-3"><ShieldCheck className="size-5 text-primary" /><h2 id="monitoring-vaults" className="font-display text-xl">Vault monitoring</h2></div>
        {vaults.isLoading && <div className="grid min-h-40 place-items-center border border-white/10"><RefreshCw className="size-5 animate-spin text-primary" /></div>}
        {vaults.isError && <div role="alert" className="border border-destructive/40 bg-destructive/5 p-5 text-sm">Could not load vaults. <button className="min-h-11 text-primary underline" onClick={() => void vaults.refetch()}>Try again</button></div>}
        {!vaults.isLoading && activeVaults.length === 0 && <EmptyState icon={Bell} title="No active confirmed vaults" description="Create and confirm a vault before enabling monitoring. Closed vaults do not require further checks." />}
        <div className="border-t border-white/10">
          {activeVaults.map((vault) => (
            <article key={vault.vaultAddress} className="flex flex-col gap-5 border-b border-white/10 py-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2"><span className={`size-2 rounded-full ${vault.monitoringEnabled ? "bg-primary" : "bg-muted-foreground"}`} /><h3 className="font-mono text-sm">{shortAddress(vault.vaultAddress)}</h3><span className="text-xs capitalize text-muted-foreground">· {vault.status}</span></div>
                <p className="mt-2 text-sm text-muted-foreground">{vault.monitoringEnabled ? (status.data?.serverMonitoring ? "On-chain state checked every few minutes by the QSHIFT server." : "On-chain state checks enabled while this page is open.") : "No automatic checks scheduled for this vault."}</p>
                {!vault.monitoringEnabled && <p className="mt-2 font-mono text-xs text-primary">{creditLabel(vault.vaultAddress)}</p>}
                {wallet.chain === "solana" && !vault.monitoringEnabled && <p className="mt-1 text-xs text-muted-foreground">The burn is sent from an EVM wallet such as MetaMask, which needs QSHIFT and a little HYPE on Elysium. Phantom then signs as the vault owner.</p>}
                {!vault.monitoringEnabled && status.data?.qshiftToken && (
                  <details className="mt-3 text-xs text-muted-foreground">
                    <summary className="min-h-11 cursor-pointer py-2 hover:text-primary">Already burned for this vault? Register the transaction</summary>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        aria-label="Elysium burn transaction hash"
                        className="field font-mono text-xs"
                        placeholder="0x… (Elysium transaction hash)"
                        spellCheck={false}
                        value={manualHash[vault.vaultAddress] ?? ""}
                        onChange={(event) => setManualHash((current) => ({ ...current, [vault.vaultAddress]: event.target.value }))}
                      />
                      <Button type="button" variant="outline" className="min-h-11 shrink-0 border-white/15" disabled={Boolean(pendingVault)} onClick={() => void registerExistingBurn(vault.vaultAddress)}>Register burn</Button>
                    </div>
                  </details>
                )}
              </div>
              <Button
                variant={vault.monitoringEnabled ? "outline" : "default"}
                className={vault.monitoringEnabled ? "min-h-11 shrink-0 border-white/15" : "min-h-11 shrink-0 bg-primary text-[#04110d]"}
                disabled={Boolean(pendingVault) || (!vault.monitoringEnabled && (!status.data?.qshiftToken || !credits.isSuccess))}
                title={!vault.monitoringEnabled && !status.data?.qshiftToken ? "Monitoring activation opens when the official QSHIFT token is configured" : undefined}
                onClick={() => void toggleMonitoring(vault.vaultAddress, !vault.monitoringEnabled)}
              >
                {pendingVault === vault.vaultAddress ? <RefreshCw className="size-4 animate-spin" /> : <Activity className="size-4" />}
                {vault.monitoringEnabled ? "Disable monitoring" : hasSavedBurn(vault.vaultAddress) ? "Enable with saved burn" : "Burn 1 QSHIFT & enable"}
              </Button>
            </article>
          ))}
        </div>
      </section>

      <TelegramAlerts />

      <section className="mt-12" aria-labelledby="alerts-heading">
        <div className="mb-5 flex items-center gap-3"><AlertTriangle className="size-5 text-primary" /><h2 id="alerts-heading" className="font-display text-xl">Recovery alerts</h2></div>
        {alerts.data?.length === 0 && <div className="border border-white/10 p-6 text-sm text-muted-foreground">No alerts recorded. An alert is created when a recovery request is confirmed on-chain or a vault is closed.</div>}
        <div className="grid gap-3">
          {alerts.data?.map((alert) => (
            <article key={alert.id} className={`border-l-2 bg-white/[0.02] p-5 ${alert.severity === "critical" ? "border-l-destructive" : "border-l-amber-400"}`}>
              <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-medium">{alert.title}</h3><time className="font-mono text-xs text-muted-foreground">{formatDate(alert.createdAt)}</time></div>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{alert.message}</p>
              <div className="mt-3 flex items-center gap-2 font-mono text-xs text-muted-foreground"><CheckCircle2 className="size-3.5" />{shortAddress(alert.vaultAddress)}</div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
