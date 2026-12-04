import { Keypair } from "@solana/web3.js";
import nacl from "tweetnacl";
import { privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { challengeMessage, verifyWalletSignature } from "../server/services/auth";

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("wallet authorization", () => {
  it("verifies a Solana owner signature and rejects another key", async () => {
    const owner = Keypair.fromSeed(Uint8Array.from({ length: 32 }, (_, index) => index + 1));
    const other = Keypair.fromSeed(Uint8Array.from({ length: 32 }, (_, index) => 255 - index));
    const message = challengeMessage({ chain: "solana", address: owner.publicKey.toBase58(), action: "monitoring:enable:vault", nonce: "ab".repeat(24) });
    const signature = bytesToHex(nacl.sign.detached(new TextEncoder().encode(message), owner.secretKey));
    await expect(verifyWalletSignature({ chain: "solana", address: owner.publicKey.toBase58(), message, signature })).resolves.toBe(true);
    await expect(verifyWalletSignature({ chain: "solana", address: other.publicKey.toBase58(), message, signature })).resolves.toBe(false);
    await expect(verifyWalletSignature({ chain: "solana", address: owner.publicKey.toBase58(), message: `${message}\nchanged`, signature })).resolves.toBe(false);
  });

  it("verifies personal_sign and binds the message to the Ethereum owner", async () => {
    const owner = privateKeyToAccount(`0x${"12".repeat(32)}`);
    const other = privateKeyToAccount(`0x${"13".repeat(32)}`);
    const message = challengeMessage({ chain: "ethereum", address: owner.address, action: "monitoring:disable:vault", nonce: "cd".repeat(24) });
    const signature = await owner.signMessage({ message });
    await expect(verifyWalletSignature({ chain: "ethereum", address: owner.address, message, signature })).resolves.toBe(true);
    await expect(verifyWalletSignature({ chain: "ethereum", address: other.address, message, signature })).resolves.toBe(false);
  });

  it("rejects malformed Solana signatures without throwing", async () => {
    const owner = Keypair.generate();
    await expect(verifyWalletSignature({ chain: "solana", address: owner.publicKey.toBase58(), message: "message", signature: "invalid" })).resolves.toBe(false);
  });
});
