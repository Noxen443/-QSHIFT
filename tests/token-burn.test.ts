import { concat, encodeAbiParameters, encodeEventTopics, encodeFunctionData, parseUnits, type Hex, type Log } from "viem";
import { describe, expect, it } from "vitest";
import {
  BurnRejectedError,
  checkMonitoringBurn,
  DEAD_ADDRESS,
  ELYSIUM_CHAIN_ID,
  encodeMonitoringBurn,
  ERC20_ABI,
  monitoringBurnTag,
} from "../contracts/elysium";

const token = "0x1111111111111111111111111111111111111111" as Hex;
const otherToken = "0x2222222222222222222222222222222222222222" as Hex;
const burner = "0x3333333333333333333333333333333333333333" as Hex;
const stranger = "0x4444444444444444444444444444444444444444" as Hex;
const zero = "0x0000000000000000000000000000000000000000" as Hex;
const solanaVault = "4wBqpZM9xaSheZzJSMawUKKwhdpChKbZ5eu5ky4Vigw";
const oneToken = parseUnits("1", 18);
const tag = monitoringBurnTag("solana", solanaVault);

function transferLog(input: { from: Hex; to: Hex; value: bigint; address?: Hex }): Log {
  return {
    address: input.address ?? token,
    topics: encodeEventTopics({ abi: ERC20_ABI, eventName: "Transfer", args: { from: input.from, to: input.to } }),
    data: encodeAbiParameters([{ type: "uint256" }], [input.value]),
  } as unknown as Log;
}

function burnCase(overrides: {
  data?: Hex;
  to?: Hex | null;
  chainId?: number;
  status?: "success" | "reverted";
  logs?: Log[];
} = {}) {
  return {
    transaction: {
      from: burner,
      to: overrides.to === undefined ? token : overrides.to,
      input: overrides.data ?? encodeMonitoringBurn({ method: "burn", amount: oneToken, tag }),
      chainId: overrides.chainId ?? ELYSIUM_CHAIN_ID,
    },
    receipt: {
      status: overrides.status ?? "success",
      logs: overrides.logs ?? [transferLog({ from: burner, to: zero, value: oneToken })],
    },
    token,
    tag,
    minimum: oneToken,
  };
}

describe("QSHIFT monitoring burn on Elysium", () => {
  it("accepts burn() of the official token tagged with the vault", () => {
    expect(checkMonitoringBurn(burnCase())).toEqual({ burner, rawAmount: oneToken });
  });

  it("accepts a transfer to the dead address for tokens without burn()", () => {
    const result = checkMonitoringBurn(burnCase({
      data: encodeMonitoringBurn({ method: "transfer", amount: oneToken, tag }),
      logs: [transferLog({ from: burner, to: DEAD_ADDRESS, value: oneToken })],
    }));
    expect(result.rawAmount).toBe(oneToken);
  });

  it("refuses a burn made for another vault", () => {
    const otherTag = monitoringBurnTag("solana", "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM");
    expect(() => checkMonitoringBurn(burnCase({ data: encodeMonitoringBurn({ method: "burn", amount: oneToken, tag: otherTag }) })))
      .toThrow("different vault");
    expect(() => checkMonitoringBurn(burnCase({
      data: encodeFunctionData({ abi: ERC20_ABI, functionName: "burn", args: [oneToken] }),
    }))).toThrow(BurnRejectedError);
  });

  it("refuses other networks, reverted transactions and calls to another contract", () => {
    expect(() => checkMonitoringBurn(burnCase({ chainId: 1 }))).toThrow("not an Elysium transaction");
    expect(() => checkMonitoringBurn(burnCase({ status: "reverted" }))).toThrow("failed on-chain");
    expect(() => checkMonitoringBurn(burnCase({ to: otherToken }))).toThrow("official QSHIFT token");
    expect(() => checkMonitoringBurn(burnCase({ to: null }))).toThrow("official QSHIFT token");
  });

  it("refuses a transfer to an ordinary address and extra bytes before the tag", () => {
    const toStranger = concat([encodeFunctionData({ abi: ERC20_ABI, functionName: "transfer", args: [stranger, oneToken] }), tag]);
    expect(() => checkMonitoringBurn(burnCase({ data: toStranger }))).toThrow("not a QSHIFT burn");
    const padded = concat([encodeFunctionData({ abi: ERC20_ABI, functionName: "burn", args: [oneToken] }), "0xdeadbeef", tag]);
    expect(() => checkMonitoringBurn(burnCase({ data: padded }))).toThrow("not a QSHIFT burn");
  });

  it("counts only Transfer events of the official token, from the burner, to a burn address", () => {
    const fakeEvents = [
      transferLog({ from: burner, to: zero, value: oneToken, address: otherToken }),
      transferLog({ from: stranger, to: zero, value: oneToken }),
      transferLog({ from: burner, to: stranger, value: oneToken }),
    ];
    expect(() => checkMonitoringBurn(burnCase({ logs: fakeEvents }))).toThrow("No QSHIFT left");
    expect(() => checkMonitoringBurn(burnCase({ logs: [transferLog({ from: burner, to: zero, value: oneToken - 1n })] })))
      .toThrow("smaller than the amount required");
  });

  it("tags Ethereum vaults case-insensitively and Solana vaults exactly", () => {
    const vault = "0xAbCdEf0123456789aBcDeF0123456789abCDef01";
    expect(monitoringBurnTag("ethereum", vault)).toBe(monitoringBurnTag("ethereum", vault.toLowerCase()));
    expect(monitoringBurnTag("solana", solanaVault)).not.toBe(monitoringBurnTag("solana", solanaVault.toLowerCase()));
    expect(monitoringBurnTag("ethereum", vault)).not.toBe(monitoringBurnTag("solana", vault));
  });
});
