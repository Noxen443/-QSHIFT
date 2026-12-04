import { randomBytes } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import nacl from "tweetnacl";
import { verifyMessage } from "viem";
import type { SupportedChain } from "../../contracts/qshift.js";

// detail: an extra human-readable line, e.g. the e-mail address that will
// receive alerts, so the wallet shows exactly what is being authorized.
export function challengeMessage(input: { chain: SupportedChain; address: string; action: string; nonce: string; detail?: string }) {
  return [
    "QSHIFT authorization",
    `Network: ${input.chain}`,
    `Address: ${input.address}`,
    `Action: ${input.action}`,
    ...(input.detail ? [input.detail] : []),
    `Nonce: ${input.nonce}`,
    "This message does not move assets or grant token approvals.",
  ].join("\n");
}

export function newNonce() {
  return randomBytes(24).toString("hex");
}

export async function verifyWalletSignature(input: {
  chain: SupportedChain;
  address: string;
  message: string;
  signature: string;
}) {
  if (input.chain === "ethereum") {
    return verifyMessage({ address: input.address as `0x${string}`, message: input.message, signature: input.signature as `0x${string}` });
  }
  if (!/^[a-fA-F0-9]{128}$/.test(input.signature)) return false;
  const signature = new Uint8Array(input.signature.match(/.{2}/g)!.map((byte) => Number.parseInt(byte, 16)));
  return nacl.sign.detached.verify(new TextEncoder().encode(input.message), signature, new PublicKey(input.address).toBytes());
}
