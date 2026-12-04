import nacl from "tweetnacl";
import { verifyMessage } from "viem";
import type { SupportedChain } from "../../contracts/qshift.js";

export function newNonce() {
  return crypto.randomUUID();
}

export function challengeMessage(input: {
  chain: SupportedChain;
  address: string;
  purpose: string;
  nonce: string;
  expiresAt: number;
}) {
  return [
    "QSHIFT authorizes this request without granting asset permissions.",
    `Chain: ${input.chain}`,
    `Address: ${input.address}`,
    `Purpose: ${input.purpose}`,
    `Nonce: ${input.nonce}`,
    `Expires: ${new Date(input.expiresAt).toISOString()}`,
  ].join("\n");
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
  const { PublicKey } = await import("@solana/web3.js");
  const signature = Buffer.from(input.signature, "base64");
  return nacl.sign.detached.verify(new TextEncoder().encode(input.message), signature, new PublicKey(input.address).toBytes());
}
