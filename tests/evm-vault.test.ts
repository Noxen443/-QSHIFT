import ganache from "ganache";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createPublicClient,
  createWalletClient,
  custom,
  encodeAbiParameters,
  formatEther,
  keccak256,
  parseEther,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import factoryArtifact from "../src/generated/QShiftVaultFactory.json";
import mockTokenArtifact from "../src/generated/MockToken.json";
import vaultArtifact from "../src/generated/QShiftVault.json";

const chain = {
  id: 31337,
  name: "Local EVM",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://localhost"] } },
} as const;

describe("QShiftVault", () => {
  let provider: ReturnType<typeof ganache.provider>;
  let publicClient: ReturnType<typeof createPublicClient>;
  let ownerClient: ReturnType<typeof createWalletClient>;
  let executorClient: ReturnType<typeof createWalletClient>;
  let factoryAddress: `0x${string}`;
  let owner: `0x${string}`;
  let recovery: `0x${string}`;

  beforeAll(async () => {
    provider = ganache.provider({
      chain: { chainId: chain.id },
      wallet: { deterministic: true, totalAccounts: 4, defaultBalance: 100 },
      logging: { quiet: true },
    });
    const transport = custom({ request: provider.request.bind(provider) });
    publicClient = createPublicClient({ chain, transport });
    const accounts = (await provider.request({ method: "eth_accounts", params: [] })) as `0x${string}`[];
    owner = accounts[0];
    recovery = accounts[1];
    ownerClient = createWalletClient({
      account: privateKeyToAccount("0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce9c46f30d7d21715b23b1d"),
      chain,
      transport,
    });
    const executorAccount = privateKeyToAccount(`0x${"09".repeat(32)}`);
    executorClient = createWalletClient({ account: executorAccount, chain, transport });
    const fundHash = await ownerClient.sendTransaction({ to: executorAccount.address, value: parseEther("10") });
    await publicClient.waitForTransactionReceipt({ hash: fundHash });
    const hash = await ownerClient.deployContract({
      abi: factoryArtifact.abi,
      bytecode: factoryArtifact.bytecode as `0x${string}`,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (!receipt.contractAddress) throw new Error("Factory deployment failed");
    factoryAddress = receipt.contractAddress;
  }, 30_000);

  async function createVault(secret: `0x${string}`, salt: `0x${string}`, delay: bigint, value: bigint) {
    const predicted = await publicClient.readContract({
      address: factoryAddress,
      abi: factoryArtifact.abi,
      functionName: "predictVault",
      args: [owner, recovery, delay, salt],
    });
    const commitment = keccak256(
      encodeAbiParameters(
        [{ type: "uint256" }, { type: "address" }, { type: "bytes32" }, { type: "address" }],
        [BigInt(chain.id), predicted, secret, recovery],
      ),
    );
    const hash = await ownerClient.writeContract({
      address: factoryAddress,
      abi: factoryArtifact.abi,
      functionName: "createVault",
      args: [recovery, commitment, delay, salt],
      value,
    });
    await publicClient.waitForTransactionReceipt({ hash });
    return predicted;
  }

  it("requires both the owner and the correct recovery secret", async () => {
    const secret = `0x${"11".repeat(32)}` as const;
    const vault = await createVault(secret, `0x${"22".repeat(32)}`, 3600n, parseEther("1"));
    expect((await publicClient.getBalance({ address: vault })) > 0n).toBe(true);

    await expect(
      ownerClient.writeContract({
        address: vault,
        abi: vaultArtifact.abi,
        functionName: "withdraw",
        args: [`0x${"33".repeat(32)}`, []],
      }),
    ).rejects.toThrow();
    await expect(
      executorClient.writeContract({ address: vault, abi: vaultArtifact.abi, functionName: "withdraw", args: [secret, []] }),
    ).rejects.toThrow();

    const before = await publicClient.getBalance({ address: recovery });
    const withdrawHash = await ownerClient.writeContract({
      address: vault,
      abi: vaultArtifact.abi,
      functionName: "withdraw",
      args: [secret, []],
    });
    await publicClient.waitForTransactionReceipt({ hash: withdrawHash });
    const after = await publicClient.getBalance({ address: recovery });
    expect(Number(formatEther(after - before))).toBeCloseTo(1, 8);
    expect(await publicClient.readContract({ address: vault, abi: vaultArtifact.abi, functionName: "closed" })).toBe(true);
    await expect(
      ownerClient.writeContract({ address: vault, abi: vaultArtifact.abi, functionName: "withdraw", args: [secret, []] }),
    ).rejects.toThrow();
  }, 30_000);

  it("enforces the timelock and lets any payer execute to the fixed destination", async () => {
    const secret = `0x${"44".repeat(32)}` as const;
    const vault = await createVault(secret, `0x${"55".repeat(32)}`, 3600n, parseEther("1.5"));

    await expect(
      executorClient.writeContract({ address: vault, abi: vaultArtifact.abi, functionName: "executeRecovery", args: [secret, []] }),
    ).rejects.toThrow();
    await expect(
      executorClient.writeContract({ address: vault, abi: vaultArtifact.abi, functionName: "requestRecovery", args: [`0x${"66".repeat(32)}`] }),
    ).rejects.toThrow();

    const requestHash = await executorClient.writeContract({
      address: vault,
      abi: vaultArtifact.abi,
      functionName: "requestRecovery",
      args: [secret],
    });
    await publicClient.waitForTransactionReceipt({ hash: requestHash });
    expect(Number(await publicClient.readContract({ address: vault, abi: vaultArtifact.abi, functionName: "recoveryRequestedAt" }))).toBeGreaterThan(0);
    await expect(
      executorClient.writeContract({ address: vault, abi: vaultArtifact.abi, functionName: "executeRecovery", args: [secret, []] }),
    ).rejects.toThrow();

    await provider.request({ method: "evm_increaseTime", params: [3601] });
    await provider.request({ method: "evm_mine", params: [] });
    const before = await publicClient.getBalance({ address: recovery });
    const executeHash = await executorClient.writeContract({
      address: vault,
      abi: vaultArtifact.abi,
      functionName: "executeRecovery",
      args: [secret, []],
    });
    await publicClient.waitForTransactionReceipt({ hash: executeHash });
    const after = await publicClient.getBalance({ address: recovery });
    expect(Number(formatEther(after - before))).toBeCloseTo(1.5, 8);
    expect(await publicClient.readContract({ address: vault, abi: vaultArtifact.abi, functionName: "closed" })).toBe(true);
  }, 30_000);

  it("sweeps ERC-20 tokens on exit and permits late-token cleanup after close", async () => {
    const secret = `0x${"77".repeat(32)}` as const;
    const vault = await createVault(secret, `0x${"88".repeat(32)}`, 3600n, 0n);
    const tokenHash = await ownerClient.deployContract({
      abi: mockTokenArtifact.abi,
      bytecode: mockTokenArtifact.bytecode as `0x${string}`,
      args: [parseEther("1000")],
    });
    const tokenReceipt = await publicClient.waitForTransactionReceipt({ hash: tokenHash });
    if (!tokenReceipt.contractAddress) throw new Error("Mock token deployment failed");
    const token = tokenReceipt.contractAddress;
    const transferHash = await ownerClient.writeContract({
      address: token,
      abi: mockTokenArtifact.abi,
      functionName: "transfer",
      args: [vault, parseEther("250")],
    });
    await publicClient.waitForTransactionReceipt({ hash: transferHash });

    const withdrawHash = await ownerClient.writeContract({
      address: vault,
      abi: vaultArtifact.abi,
      functionName: "withdraw",
      args: [secret, [token]],
    });
    await publicClient.waitForTransactionReceipt({ hash: withdrawHash });
    expect(await publicClient.readContract({ address: token, abi: mockTokenArtifact.abi, functionName: "balanceOf", args: [recovery] })).toBe(parseEther("250"));

    const lateTransferHash = await ownerClient.writeContract({
      address: token,
      abi: mockTokenArtifact.abi,
      functionName: "transfer",
      args: [vault, parseEther("25")],
    });
    await publicClient.waitForTransactionReceipt({ hash: lateTransferHash });
    const sweepHash = await executorClient.writeContract({
      address: vault,
      abi: vaultArtifact.abi,
      functionName: "sweepAfterClose",
      args: [token],
    });
    await publicClient.waitForTransactionReceipt({ hash: sweepHash });
    expect(await publicClient.readContract({ address: token, abi: mockTokenArtifact.abi, functionName: "balanceOf", args: [recovery] })).toBe(parseEther("275"));
  }, 30_000);
});
