import { createHash, timingSafeEqual } from "node:crypto";

// Constant-time string comparison for secrets sent in headers.
export function safeEqual(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function sha256Hex(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
