import { describe, expect, it } from "vitest";
import { ethereumAccountKind } from "../server/services/rpc";

describe("ethereumAccountKind", () => {
  it("treats an EIP-7702 delegated wallet as a wallet, not a contract", () => {
    const delegation = "0xef01005a7fc11397e9a8ad41bf10bf13f22b0a63f96f6d";
    expect(ethereumAccountKind(delegation, 10n, 5)).toBe("wallet");
  });

  it("still reports real contract code as a contract", () => {
    expect(ethereumAccountKind("0x6080604052348015600f57600080fd5b50", 0n, 1)).toBe("contract");
  });

  it("does not mistake longer code that starts like a delegation for one", () => {
    const longer = "0xef01005a7fc11397e9a8ad41bf10bf13f22b0a63f96f6d00";
    expect(ethereumAccountKind(longer, 0n, 1)).toBe("contract");
  });

  it("separates unfunded addresses from used wallets", () => {
    expect(ethereumAccountKind(undefined, 0n, 0)).toBe("unfunded");
    expect(ethereumAccountKind(undefined, 0n, 3)).toBe("wallet");
    expect(ethereumAccountKind("0x", 1n, 0)).toBe("wallet");
  });
});
