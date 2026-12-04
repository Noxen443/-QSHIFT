# QSHIFT emergency exit: get your funds out without the QSHIFT website

QSHIFT vaults are smart contracts (Ethereum) and program accounts (Solana). They do not
depend on the QSHIFT website or servers. If www.quantumshift.fast is down or gone, you
can still close your vault yourself, directly on the blockchain, by following this guide.

This guide is kept in two places: on the site at `/exit`, and in the project's repository
at `docs/EMERGENCY-EXIT.md` (https://github.com/Noxen443/-QSHIFT). Save or print a copy
now, while everything works.

> **Where the money goes.** Every exit (immediate withdrawal and timed recovery) closes the
> vault and sends its balance to the vault's **fixed recovery destination**, the address you
> chose when you created the vault. Nobody can change it: not you, not QSHIFT, not a
> "support agent". There is no way to send vault funds anywhere else.

## Contents

1. [Read this first: safety](#1-read-this-first-safety)
2. [What you need](#2-what-you-need)
3. [Ethereum: exit on Etherscan](#3-ethereum-exit-on-etherscan)
4. [Solana: exit with the script](#4-solana-exit-with-the-script)
5. [If something goes wrong](#5-if-something-goes-wrong)
6. [For the operator](#6-for-the-operator)

---

## 1. Read this first: safety

- **QSHIFT will never DM you.** No one from QSHIFT will message you on Telegram, Discord,
  X or anywhere else to "help" with a recovery. Alert emails come only from an
  @quantumshift.fast address, only if you turned them on, and never ask for your recovery
  secret, seed phrase or private key. Anyone who asks for them is a scammer.
- **Never give your recovery secret, seed phrase or private key to anyone.** Never type the
  secret into a website you do not trust. In this guide the only website where you type it
  is **etherscan.io** (check the spelling in the address bar), on the **Write Contract** tab
  of **your own vault address**.
- **The recovery destination is fixed.** Anyone who says they can send your vault funds to a
  different address, or "unlock" them for a fee, is lying.
- **Your secret becomes public once used.** Starting a recovery or withdrawing puts the secret
  on the blockchain. That is expected and safe: it can only ever send funds to the fixed
  destination, and the vault closes.
- **Check every address character by character** before you confirm anything in your wallet.

## 2. What you need

Your **recovery card** (the file `qshift-recovery-….txt` you downloaded when you created the
vault). It has these lines:

| Line on the card | What it is |
| --- | --- |
| `Network:` | Ethereum mainnet or Solana mainnet |
| `Vault:` | The vault address |
| `Recovery destination:` | Where the funds will go (fixed) |
| `Secret:` | **The recovery secret**: `0x` followed by 64 characters `0-9` / `a-f` |
| `Vault salt:` | Not needed for an exit. Looks like a secret: do not confuse them |
| `Commitment:` | Not needed for an exit. Looks like a secret: do not confuse them |

Then choose one of two ways out:

| | Immediate withdrawal | Timed recovery |
| --- | --- | --- |
| Needs | Recovery secret **and** the owner wallet (the wallet that created the vault) | Recovery secret only (any wallet can send the transactions) |
| Time | One transaction, done | Two transactions: **request**, wait the vault's delay (e.g. 24 hours), then **execute** |
| Pays to | Fixed recovery destination | Fixed recovery destination |
| Use it when | You still control the owner wallet | The owner wallet is lost or compromised |

---

## 3. Ethereum: exit on Etherscan

You need a browser wallet (for example MetaMask) on **Ethereum Mainnet** with a little ETH
for gas. For immediate withdrawal it must be the **owner** wallet. For timed recovery any
wallet works.

### 3.1 Open your vault and check it

1. Go to `https://etherscan.io/address/<your vault address>` (the `Vault:` line).
2. Click the **Contract** tab, then **Read Contract**. You will see:
   - `owner`: the wallet that may use immediate withdrawal.
   - `recovery`: the fixed destination. It must match your card.
   - `recoveryDelay`: the waiting time in seconds (3600 = 1 hour, 86400 = 24 hours,
     604800 = 7 days, 2592000 = 30 days).
   - `recoveryRequestedAt`: `0` if no recovery has started; otherwise the start time
     (a Unix timestamp in seconds).
   - `closed`: `false` while the vault is open; `true` once it has been emptied.
3. The **ETH balance** is at the top of the address page. ERC-20 tokens held by the vault are
   in the **Token Holdings** drop-down. Click each token to see its **contract address**
   (you need these addresses to take tokens out, see below).

If the Contract tab shows only bytecode and a "Verify and Publish" link, with no
**Write Contract** tab, see [No Write Contract tab](#no-write-contract-tab).

### 3.2 Connect your wallet

1. On the **Contract** tab click **Write Contract**.
2. Click **Connect to Web3**, choose your wallet and approve. Make sure the wallet is on
   **Ethereum Mainnet**.

The vault has these write functions (ignore `setCommitment`: only the factory can use it):

| Function | Arguments | Who can call it |
| --- | --- | --- |
| `withdraw` | `secret (bytes32)`, `tokens (address[])` | Only the `owner` wallet |
| `requestRecovery` | `secret (bytes32)` | Any wallet |
| `executeRecovery` | `secret (bytes32)`, `tokens (address[])` | Any wallet, after the delay |
| `sweepAfterClose` | `token (address)` | Any wallet, only after the vault is closed |

How to fill the fields:

- **`secret (bytes32)`**: the `Secret:` line of your card, exactly as written:
  `0x` + 64 hex characters, e.g. `0x3f9a…` (66 characters in total, no spaces).
- **`tokens (address[])`**: the ERC-20 token contracts to take out, in square brackets.
  - ETH only: type `[]`
  - With tokens: `[0xTokenAddress1,0xTokenAddress2]`. If Etherscan shows an input error,
    put each address in double quotes: `["0xTokenAddress1","0xTokenAddress2"]`.
  - The vault's whole ETH balance is always included. Tokens are only included if you list
    them (you can still take forgotten tokens out later with `sweepAfterClose`).

### 3.3 Option A: immediate withdrawal (owner wallet + secret)

1. Connect the **owner** wallet (the `owner` value from Read Contract).
2. Open **`withdraw`**. Fill `secret` and `tokens` as above.
3. Click **Write**, check the transaction in your wallet and confirm.
4. When it succeeds, `closed` becomes `true` and the ETH (and listed tokens) are at the
   recovery destination.

### 3.4 Option B: timed recovery (secret only, any wallet)

1. Connect any wallet with a little ETH for gas.
2. Open **`requestRecovery`**. Fill `secret`. Click **Write** and confirm.
   This only starts the timer. Note the time of this transaction.
3. Wait for the vault's delay (`recoveryDelay`, e.g. 24 hours) to pass after that time.
4. Open **`executeRecovery`**. Fill `secret` and `tokens`. Click **Write** and confirm.
   Any wallet can do this step; the funds still go only to the fixed destination.

### 3.5 Tokens left behind

After the vault is closed, anyone can call **`sweepAfterClose`** with one token contract
address (`token (address)`, e.g. `0xTokenAddress`, no brackets) to send that token's whole
balance in the vault to the recovery destination. Repeat for each token. (Plain ETH transfers
to a closed vault are rejected.)

### No Write Contract tab

Etherscan only shows Write Contract for contracts whose source code is verified. Vaults are
normally recognised automatically once the operator has verified the contracts (see
[For the operator](#6-for-the-operator)). If your vault is not, **anyone** can verify it
(it is free and does not need the operator); the steps are in section 6. Do not use
unofficial "recovery" sites as a shortcut.

---

## 4. Solana: exit with the script

Solana has no "Write Contract" page in block explorers, so the repository includes a small
script, `scripts/solana-exit.mjs`, that talks to the QSHIFT program directly. It runs on
your computer; nothing is sent to QSHIFT.

Prefer **timed recovery**: it only needs the secret and a throwaway "fee payer" wallet with
a little SOL (about 0.01 SOL). It does **not** need the owner wallet's private key.

Note: Solana vaults hold native SOL only. This program version does not recover SPL tokens.

### 4.1 One-time setup on Windows

1. **Install Node.js.** Go to https://nodejs.org, download the **LTS** Windows Installer
   (`.msi`) and install it with the default options.
2. **Download the QSHIFT repository.** Open https://github.com/Noxen443/-QSHIFT, click the
   green **Code** button, then **Download ZIP**. (Direct link:
   https://github.com/Noxen443/-QSHIFT/archive/refs/heads/master.zip.) Right-click the ZIP,
   choose **Extract All**, then open the extracted folders until you see `package.json`,
   `scripts` and `docs`.
   If you use Git: `git clone https://github.com/Noxen443/-QSHIFT.git`
3. **Open a Command Prompt in that folder.** Click the address bar of File Explorer, type
   `cmd` and press Enter. A black window opens in the right folder.
   (Use Command Prompt rather than PowerShell: it does not keep a saved history of what you
   type.)
4. **Install the dependencies.** Type the following and press Enter, then wait a few minutes:

   ```
   npm ci
   ```

   Warnings (for example `EBADENGINE` or `deprecated`) are normal. If it fails, try
   `npm ci --omit=dev`: the script only needs the main dependencies.

In the commands below, replace:

- `<VAULT>` with the `Vault:` line of your card,
- `<SECRET>` with the `Secret:` line of your card (`0x` + 64 characters). If you prefer not to
  type it on the command line, write a single dash `-` instead and the script will ask for it,
- `<PROGRAM_ID>` with the QSHIFT program id (step 4.2).

Tip: in Command Prompt, right-click pastes the clipboard.

### 4.2 Check your vault and find the program id

```
node scripts/solana-exit.mjs status <VAULT>
```

This prints the owner, the fixed recovery destination, the balance, the delay, whether a
recovery has been requested (and when it becomes available) and whether the vault is closed.
It also prints **Program (account owner)**: the program that controls your vault. Check it
against the official QSHIFT program id (published in the project's README and announcements)
and use it as `<PROGRAM_ID>` below.

### 4.3 Timed recovery (recommended)

1. **Create a throwaway fee-payer wallet:**

   ```
   node scripts/solana-exit.mjs new-payer fee-payer.json
   ```

   It prints a **Fee-payer address**. Send about **0.01 SOL** to it from any wallet or
   exchange. This only pays network fees; the vault's SOL never goes there.
2. **Start the recovery:**

   ```
   node scripts/solana-exit.mjs request-recovery <VAULT> <SECRET> fee-payer.json --program <PROGRAM_ID>
   ```

   The script checks that the secret belongs to the vault, simulates the transaction, shows
   a summary and asks you to type `YES`. Nothing is sent before that. It then prints when the
   recovery becomes available.
3. **Wait** for the vault's delay. `status` shows the exact time.
4. **Complete the recovery:**

   ```
   node scripts/solana-exit.mjs execute-recovery <VAULT> <SECRET> fee-payer.json --program <PROGRAM_ID>
   ```

   Type `YES`. The vault closes and its whole SOL balance goes to the fixed recovery
   destination. Check it on https://solscan.io (the script prints the link).
5. Delete `fee-payer.json` when you are done (the few cents left in it stay there).

### 4.4 Immediate withdrawal with the owner key (only if you must)

This needs the **owner wallet's private key** in a file on your computer. That key controls
the whole owner wallet, not only the vault.

> **Warning.** Anyone who gets this file can empty the owner wallet. Only do this on a
> computer you trust, never send the file to anyone, never upload it anywhere, and delete it
> (and empty the Recycle Bin) right after. If you are not comfortable with this, use timed
> recovery instead: it never needs a private key.

1. Export the private key from your wallet (in Phantom: Settings → your account →
   **Show Private Key**; wording differs between wallets). Paste it into a new Notepad file
   and save it in the repository folder as `owner-key.txt`. A Solana CLI key file
   (a JSON array of 64 numbers) also works.
2. Make sure the owner wallet has a little SOL (about 0.01) for the fee.
3. Run:

   ```
   node scripts/solana-exit.mjs withdraw <VAULT> <SECRET> owner-key.txt --program <PROGRAM_ID>
   ```

   Type `YES`. The vault closes and its SOL goes to the fixed recovery destination.
4. **Delete `owner-key.txt`** and empty the Recycle Bin.

Options for every command: `--rpc <url>` uses another Solana RPC (default
`https://api.mainnet-beta.solana.com`). If you see repeated "429 Too Many Requests" messages,
add `--rpc https://solana-rpc.publicnode.com`.

---

## 5. If something goes wrong

Nothing is lost when a transaction fails: you only pay the network fee, and you can try again.

| Message | Meaning and fix |
| --- | --- |
| `InvalidSecret`, "secret does not belong to this vault" | Wrong secret. Use the `Secret:` line (not `Vault salt` or `Commitment`) of the card for **this** vault, complete, with `0x`. |
| `NotOwner`, "key file is for … but the vault owner is …" | Immediate withdrawal needs the owner wallet. Use timed recovery instead. |
| `RecoveryAlreadyRequested` | A recovery is already running. Wait for the delay, then execute it. |
| `RecoveryNotRequested` | Run `requestRecovery` / `request-recovery` first. |
| `RecoveryDelayNotElapsed` | The delay has not passed yet. Wait and try again. |
| `VaultIsClosed` / `VaultClosed`, or "No account exists" on Solana | The vault was already emptied to the recovery destination. On Ethereum, use `sweepAfterClose` for any token left behind. |
| `TransferFailed` (Ethereum) | One listed token refused the transfer. Try again without it (e.g. `[]`), then use `sweepAfterClose` for the others. |
| "fee payer … has 0 SOL" | Send about 0.01 SOL to the fee-payer address. |

---

## 6. For the operator

Users can only use the Etherscan steps if the vault contracts show a **Write Contract** tab,
and only use the Solana steps if the repository stays reachable. Before accepting deposits:

1. **Verify the factory on Etherscan** right after deployment (`Verify and Publish` on the
   factory address). Use exactly the compiler settings that produced the deployed bytecode.
   For the artifact built by `npm run compile:evm` (`scripts/compile-evm.mjs`) these are:
   - Compiler: **v0.8.39+commit.ce47f2c8** (the `solc` version in `package-lock.json`)
   - Optimization: **enabled, 200 runs**; EVM version: **shanghai**; via-IR: **off**
   - License: MIT
   - Compiler type: **Solidity (Standard-Json-Input)**, with this input file (compiling only
     `QShiftVaultFactory.sol` gives byte-identical output to the compile script):

     ```
     node -e "const fs=require('fs');fs.writeFileSync('qshift-standard-input.json',JSON.stringify({language:'Solidity',sources:{'QShiftVaultFactory.sol':{content:fs.readFileSync('contracts-evm/QShiftVaultFactory.sol','utf8')}},settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}))"
     ```

2. **Verify one vault** (for example your own first vault) as contract `QShiftVault` with the
   same input. Vaults are full contracts created by the factory with
   `new QShiftVault{salt: …}` (CREATE2), **not** minimal proxies, so there is no
   "Is this a proxy?" step. If Etherscan does not fill in the constructor arguments, they are
   `abi.encode(owner, recovery, recoveryDelay)` of that vault (values from Read Contract):

   ```
   node --input-type=module -e "import {encodeAbiParameters} from 'viem';console.log(encodeAbiParameters([{type:'address'},{type:'address'},{type:'uint256'}],['0xOWNER','0xRECOVERY',86400n]).slice(2))"
   ```

   Etherscan then usually shows every other vault as **"Similar Match"** with Read/Write
   Contract tabs. Open a second vault to confirm. Any vault that is not matched can be verified
   the same way, by anyone.
3. **Publish the official addresses** (Ethereum factory address and Solana program id) in the
   README and announcements, so users can check the program id that `status` prints.
4. **Keep the GitHub repository public** (or publish a mirror or release ZIP with
   `scripts/solana-exit.mjs`, `package.json`, `package-lock.json` and this guide). If users
   cannot download it, they cannot use the Solana steps.
5. If the Solana program or the account layout changes, update `scripts/solana-exit.mjs`
   (it copies the instruction encoding from `src/lib/vaultTransactions.ts` and the account
   layout from `programs/qshift-vault/src/lib.rs`).
