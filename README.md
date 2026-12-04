# QSHIFT Protection Console

Non-custodial recovery vaults and wallet readiness for **Solana** and **Ethereum**.

QSHIFT separates everyday wallet access from the ability to empty a vault. A vault is
controlled by two independent proofs: the owner wallet and a recovery secret that is
generated in the browser and never leaves the user's device. Every vault has a fixed
recovery destination and a recovery delay that nobody, including QSHIFT, can change.

## What is in this repository

| Path | Purpose |
| --- | --- |
| `src/` | React 19 + Vite + Tailwind frontend (landing page and protection console) |
| `server/` | Hono + tRPC backend: wallet scans, vault registry, monitoring, burn verification |
| `db/` | Drizzle ORM schema and SQL migrations (MySQL) |
| `contracts/` | Shared TypeScript types, constants and ABIs used by both frontend and backend |
| `contracts-evm/` | Solidity sources: `QShiftVaultFactory` / `QShiftVault` (CREATE2 vaults) and a test token |
| `programs/qshift-vault/` | Anchor (Rust) program: PDA vaults with timed recovery on Solana |
| `tests/` | Vitest suites: EVM vault behaviour on Ganache, wallet signature auth, burn parsing |
| `api/` | Vercel serverless entry that mounts the Hono app under `/api/*` |

## Requirements

- Node.js 22 and npm (package.json pins `22.x`, the version the Vercel build uses)
- A MySQL 8 compatible database (TiDB Cloud, Railway, RDS or self-hosted) for the registry
- Optional: Rust, Solana CLI 4.x and Anchor CLI 1.2.2 (`cargo install --git https://github.com/otter-sec/anchor --tag v1.2.2 anchor-cli --locked`) to build and deploy the program, which stays on `anchor-lang` 0.30.1

## Local development

```bash
npm ci
cp .env.example .env        # fill in DATABASE_URL at least
npm run db:migrate          # creates the vaults, alerts, service_events and auth_challenges tables
npm run dev                 # http://localhost:3000 (frontend + /api on the same port)
```

Without `DATABASE_URL` the UI still renders and the public readers work, but any route
that touches the registry (vault lists, stats, monitoring) returns an error.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with the Hono API mounted at `/api` |
| `npm run check` | TypeScript type check for app, server and config |
| `npm run lint` | ESLint |
| `npm test` | Compiles the Solidity contracts, then runs the Vitest suites |
| `npm run build` | Builds the SPA to `dist/public` and the Node server bundle to `dist/boot.js` |
| `npm start` | Serves the production build with Node (`NODE_ENV=production`, port `PORT` or 3000) |
| `npm run db:generate` / `db:migrate` / `db:push` | Drizzle Kit migration commands |
| `npm run compile:evm` | Recompiles `contracts-evm/*.sol` into `src/generated/*.json` |

## Environment variables

See `.env.example` for the full list. In short:

- `DATABASE_URL` is the only variable required in production.
- `VITE_EVM_FACTORY_ADDRESS`, `VITE_SOLANA_PROGRAM_ID` and `VITE_QSHIFT_TOKEN` turn on
  vault creation, monitoring activation and token info. Until they are set, the console
  shows every dependent feature as **pending** and never requests a signature.
- `ETHEREUM_RPC_URL`, `SOLANA_RPC_URL`, `VITE_SOLANA_RPC_URL` and `ELYSIUM_RPC_URL` override
  the public RPC endpoints. Recommended for production to avoid public rate limits.
- `CRON_SECRET` turns on scheduled monitoring and `RESEND_API_KEY` turns on e-mail alerts
  (see below).

## Scheduled monitoring and e-mail alerts

`GET /api/cron/monitor` with `Authorization: Bearer <CRON_SECRET>` reads every vault with
monitoring enabled on-chain, records status changes once (a confirmed recovery request is a
critical alert, a closed vault a warning), e-mails new alerts to confirmed addresses and
deletes stale records. Call it every 5 minutes from an external scheduler such as
cron-job.org (Vercel Hobby crons run at most once a day; `vercel.json` adds a daily run as
a fallback, and Vercel sends the same header itself when `CRON_SECRET` is set).

E-mail goes out through [Resend](https://resend.com). With `RESEND_API_KEY` set and the
sending domain verified in Resend, the Monitoring page offers "E-mail alerts": the owner
wallet signs a challenge that names the address, the server stores it unconfirmed and sends
a confirmation link (`/alerts/confirm`, valid 24 hours; the page only confirms when the
button is pressed, so mail scanners that open links do not confirm by themselves). One
address per wallet. Every alert carries a one-click unsubscribe header
(`POST /api/alerts/email/unsubscribe`) and a link to `/alerts/unsubscribe`; the owner can
also turn alerts off with a signature on the Monitoring page. A rejected address (Resend
answers 400/422) is dropped; other failures are retried on the next run for alerts up to
24 hours old. `ALERT_EMAIL_FROM` overrides the sender (default
`QSHIFT Alerts <alerts@quantumshift.fast>`); replies go to support@quantumshift.fast.

Run `npm run db:migrate` after upgrading: migration `0001` adds `alerts.notified_at`
(and a `telegram_links` table from an earlier design) and `0002` replaces that table with
`alert_emails`.

`tests/monitoring-email.integration.test.ts` exercises all of this against a real
database when `QSHIFT_TEST_DATABASE_URL` points at a migrated, disposable MySQL database.

## Deploying

### Vercel

The repository is ready for Vercel: `vercel.json` builds the SPA from `dist/public` and
rewrites `/api/*` to the single serverless function in `api/index.ts` (a bracketed `[...path]` name is not a catch-all outside Next.js). `regions` pins that function to `fra1` (Frankfurt, AWS eu-central-1), next to the production database; if your database lives in another region, change it to the matching Vercel region code. Set the environment
variables above in the Vercel project, then deploy. Run `npm run db:migrate` once against
the production database before the first deploy.

### Standalone Node

```bash
npm ci
npm run build
NODE_ENV=production DATABASE_URL=... node dist/boot.js
```

The server serves the SPA, the API and a client log sink from one port.

## Going live with real vaults

Vault features are intentionally disabled until the official deployments exist:

1. **Ethereum**: deploy `contracts-evm/QShiftVaultFactory.sol` to mainnet (any tool that
   targets Solidity 0.8.24+, EVM `shanghai`). Set `VITE_EVM_FACTORY_ADDRESS`.
2. **Solana**: build the Anchor program in `programs/qshift-vault` with `anchor build`,
   deploy it, update `declare_id!` and `Anchor.toml` with the deployed program id, and set
   `VITE_SOLANA_PROGRAM_ID`.
3. **Token**: create the QSHIFT ERC-20 on Elysium (Kinetiq's network, chain id 99901, gas in
   HYPE) and set `VITE_QSHIFT_TOKEN`. A `burn(uint256)` function (OpenZeppelin
   `ERC20Burnable`) is preferred; without it, burns go to `0x…dEaD`.
4. Have the contracts and program audited before accepting real funds.

## Security model (summary)

- The recovery secret and vault salt are generated with `crypto.getRandomValues` in the
  browser. Only a keccak commitment is sent on-chain; the backend never receives the secret.
- Immediate withdrawal needs the owner signature **and** the secret. Timed recovery needs
  the secret, then the configured delay, and always pays out to the fixed recovery address.
- Monitoring activation, for Ethereum and Solana vaults alike, requires a verified burn of
  1 QSHIFT on Elysium whose transaction names the vault (32 bytes appended to the ERC-20
  call), plus a single-use challenge signed by the vault owner. Withdrawal and recovery
  never require QSHIFT.
- The backend registers a vault only after reading the confirmed transaction and the
  on-chain account or contract state.
