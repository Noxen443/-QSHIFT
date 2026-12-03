import fs from "node:fs";
import path from "node:path";
import solc from "solc";

const root = process.cwd();
const sourceNames = fs.readdirSync(path.join(root, "contracts-evm")).filter((name) => name.endsWith(".sol"));
const sources = Object.fromEntries(sourceNames.map((name) => [
  name,
  { content: fs.readFileSync(path.join(root, "contracts-evm", name), "utf8") },
]));
const input = {
  language: "Solidity",
  sources,
  settings: {
    evmVersion: "shanghai",
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};
const output = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = output.errors?.filter((entry) => entry.severity === "error") ?? [];
if (errors.length) {
  for (const error of errors) console.error(error.formattedMessage);
  process.exit(1);
}
const target = path.join(root, "src", "generated");
fs.mkdirSync(target, { recursive: true });
for (const sourceName of sourceNames) {
  for (const [name, contract] of Object.entries(output.contracts[sourceName])) {
    const artifact = { contractName: name, abi: contract.abi, bytecode: `0x${contract.evm.bytecode.object}` };
    fs.writeFileSync(path.join(target, `${name}.json`), `${JSON.stringify(artifact, null, 2)}\n`);
  }
}
console.log(`Compiled ${sourceNames.join(", ")}`);
