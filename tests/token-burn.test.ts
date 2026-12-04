import { describe, expect, it } from "vitest";
import { extractQshiftBurnAmounts } from "../server/services/token";

const owner = "4wBqpZM9xaSheZzJSMawUKKwhdpChKbZ5eu5ky4Vigw";
const mint = "4wBqpZM9xaSheZzJSMawUKKwhdpChKbZ5eu5ky4Vigw";

function burnChecked(amount: string, overrides: Record<string, unknown> = {}) {
  return {
    program: "spl-token",
    parsed: {
      type: "burnChecked",
      info: { account: "token-account", mint, owner, tokenAmount: { amount, decimals: 9 }, ...overrides },
    },
  };
}

describe("QSHIFT burn parsing", () => {
  it("accepts only the owner burn for the official mint", () => {
    expect(extractQshiftBurnAmounts([burnChecked("1000000000")], owner, mint)).toEqual([1_000_000_000n]);
    expect(extractQshiftBurnAmounts([burnChecked("1000000000", { mint: "other" })], owner, mint)).toEqual([]);
    expect(extractQshiftBurnAmounts([burnChecked("1000000000", { owner: "other" })], owner, mint)).toEqual([]);
  });

  it("supports legacy burn instructions and ignores unrelated or ambiguous instructions", () => {
    const legacyBurn = { program: "spl-token", parsed: { type: "burn", info: { mint, owner, amount: "42" } } };
    const transfer = { program: "spl-token", parsed: { type: "transfer", info: { mint, owner, amount: "99" } } };
    const partiallyDecoded = { programId: "token", accounts: [], data: "abc" };
    expect(extractQshiftBurnAmounts([legacyBurn, transfer, partiallyDecoded], owner, mint)).toEqual([42n]);
    expect(extractQshiftBurnAmounts([burnChecked("1"), burnChecked("2")], owner, mint)).toEqual([1n, 2n]);
  });
});
