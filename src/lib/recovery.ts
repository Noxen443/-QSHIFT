import { PublicKey } from "@solana/web3.js";
import { bytesToHex, concat, encodeAbiParameters, isAddress, keccak256, stringToHex } from "viem";
import type { SupportedChain } from "@contracts/qshift";

export type RecoveryMaterial = {
  secret: `0x${string}`;
  salt: `0x${string}`;
  commitment: `0x${string}`;
  vaultAddress: string;
};

export function randomBytes32(): `0x${string}` {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
}

export function validChainAddress(chain: SupportedChain, address: string) {
  if (chain === "ethereum") return isAddress(address);
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

export function buildCommitment(input: {
  chain: SupportedChain;
  vaultAddress: string;
  secret: `0x${string}`;
  recoveryAddress: string;
}): `0x${string}` {
  if (input.chain === "ethereum") {
    return keccak256(
      encodeAbiParameters(
        [{ type: "uint256" }, { type: "address" }, { type: "bytes32" }, { type: "address" }],
        [1n, input.vaultAddress as `0x${string}`, input.secret, input.recoveryAddress as `0x${string}`],
      ),
    );
  }
  return keccak256(
    concat([
      stringToHex("QSHIFT_SOLANA_VAULT_V1"),
      bytesToHex(new PublicKey(input.vaultAddress).toBytes()),
      input.secret,
      bytesToHex(new PublicKey(input.recoveryAddress).toBytes()),
    ]),
  );
}

export function downloadRecoveryCard(material: RecoveryMaterial, chain: SupportedChain, recoveryAddress: string) {
  const content = [
    "QSHIFT — RECOVERY CARD",
    "Keep this file offline. Anyone with the secret may be able to initiate recovery.",
    "",
    `Network: ${chain === "ethereum" ? "Ethereum mainnet" : "Solana mainnet"}`,
    `Vault: ${material.vaultAddress}`,
    `Recovery destination: ${recoveryAddress}`,
    `Secret: ${material.secret}`,
    `Vault salt: ${material.salt}`,
    `Commitment: ${material.commitment}`,
    "",
    "QSHIFT never receives this secret. Do not upload this file to cloud storage,",
    "send it to support, or share it in Telegram. Verify every address before signing.",
    "A recovery transaction moves assets to the fixed destination above after its delay.",
  ].join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `qshift-recovery-${material.vaultAddress.slice(0, 10)}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}
