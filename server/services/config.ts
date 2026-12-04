import type { DeploymentStatus } from "../../contracts/qshift.js";

export function deploymentStatus(): DeploymentStatus {
  const ethereumFactoryAddress = process.env.VITE_EVM_FACTORY_ADDRESS || null;
  const solanaProgramId = process.env.VITE_SOLANA_PROGRAM_ID || null;
  const qshiftMint = process.env.VITE_QSHIFT_MINT || null;
  return {
    ethereumVaults: Boolean(ethereumFactoryAddress),
    solanaVaults: Boolean(solanaProgramId),
    qshiftToken: Boolean(qshiftMint),
    ethereumFactoryAddress,
    solanaProgramId,
    qshiftMint,
  };
}
