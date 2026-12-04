import { isAddress } from "viem";
import type { DeploymentStatus } from "../../contracts/qshift.js";

export function deploymentStatus(): DeploymentStatus {
  const ethereumFactoryAddress = process.env.VITE_EVM_FACTORY_ADDRESS || null;
  const solanaProgramId = process.env.VITE_SOLANA_PROGRAM_ID || null;
  // The QSHIFT ERC-20 on Elysium. A value that is not an EVM address counts as
  // "not configured" rather than reaching the RPC and failing every burn.
  const rawToken = process.env.VITE_QSHIFT_TOKEN?.trim() || null;
  const qshiftTokenAddress = rawToken && isAddress(rawToken, { strict: false }) ? rawToken : null;
  return {
    ethereumVaults: Boolean(ethereumFactoryAddress),
    solanaVaults: Boolean(solanaProgramId),
    qshiftToken: Boolean(qshiftTokenAddress),
    ethereumFactoryAddress,
    solanaProgramId,
    qshiftTokenAddress,
    serverMonitoring: Boolean(process.env.CRON_SECRET?.trim()),
    telegramAlerts: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
  };
}
