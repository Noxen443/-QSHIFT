export const SUPPORTED_CHAINS = ["solana", "ethereum"] as const;
export type SupportedChain = (typeof SUPPORTED_CHAINS)[number];

export type VaultStatus = "active" | "recovery" | "closed";

export type WalletScan = {
  chain: SupportedChain;
  address: string;
  balance: string;
  assetSymbol: "SOL" | "ETH";
  accountKind: "wallet" | "contract" | "program" | "unfunded";
  hasActivity: boolean;
  confirmedVaults: number;
  monitoredVaults: number;
  setupScore: number;
  observedAt: Date;
  findings: string[];
};

export type PublicStats = {
  confirmedVaults: number;
  monitoredVaults: number;
  burnedQshift: string;
  solanaVaults: number;
  ethereumVaults: number;
};

export type DeploymentStatus = {
  ethereumVaults: boolean;
  solanaVaults: boolean;
  qshiftToken: boolean;
  ethereumFactoryAddress: string | null;
  solanaProgramId: string | null;
  // The QSHIFT ERC-20 contract on Elysium (see contracts/elysium.ts).
  qshiftTokenAddress: string | null;
  // Scheduled server-side checks (/api/cron/monitor) are set up: CRON_SECRET.
  serverMonitoring: boolean;
  // Alerts can be pushed to Telegram: TELEGRAM_BOT_TOKEN.
  telegramAlerts: boolean;
};

export const QSHIFT_TOTAL_SUPPLY = "1000000000";
export const MONITORING_BURN_QSHIFT = "1";

export const VAULT_FACTORY_ABI = [
  {
    type: "function",
    name: "createVault",
    stateMutability: "payable",
    inputs: [
      { name: "recovery", type: "address" },
      { name: "commitment", type: "bytes32" },
      { name: "recoveryDelay", type: "uint256" },
      { name: "salt", type: "bytes32" },
    ],
    outputs: [{ name: "vault", type: "address" }],
  },
  {
    type: "function",
    name: "predictVault",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "recovery", type: "address" },
      { name: "recoveryDelay", type: "uint256" },
      { name: "salt", type: "bytes32" },
    ],
    outputs: [{ name: "predicted", type: "address" }],
  },
  {
    type: "event",
    name: "VaultCreated",
    inputs: [
      { name: "owner", type: "address", indexed: true },
      { name: "vault", type: "address", indexed: true },
      { name: "recovery", type: "address", indexed: true },
      { name: "commitment", type: "bytes32", indexed: false },
      { name: "recoveryDelay", type: "uint256", indexed: false },
    ],
  },
] as const;

export const VAULT_ABI = [
  {
    type: "function",
    name: "closed",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "closed", type: "bool" }],
  },
  {
    type: "function",
    name: "recoveryRequestedAt",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "requestedAt", type: "uint256" }],
  },
  {
    type: "function",
    name: "withdraw",
    stateMutability: "nonpayable",
    inputs: [
      { name: "secret", type: "bytes32" },
      { name: "tokens", type: "address[]" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "requestRecovery",
    stateMutability: "nonpayable",
    inputs: [{ name: "secret", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "executeRecovery",
    stateMutability: "nonpayable",
    inputs: [
      { name: "secret", type: "bytes32" },
      { name: "tokens", type: "address[]" },
    ],
    outputs: [],
  },
] as const;
