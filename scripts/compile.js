const fs = require("fs"), path = require("path"), solc = require("solc");
const root = path.join(__dirname, "..");
function compile(file) {
  const src = fs.readFileSync(path.join(root, "contracts", file), "utf8");
  const input = { language: "Solidity", sources: { [file]: { content: src } },
    settings: { evmVersion: "shanghai", optimizer: { enabled: true, runs: 200 },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } } } };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errs = (out.errors || []).filter(e => e.severity === "error");
  if (errs.length) { console.error(errs.map(e => e.formattedMessage).join("\n")); process.exit(1); }
  return out.contracts[file];
}
const artifacts = { ...compile("PayLinkEscrow.sol"), ...compile("MockUSD8.sol") };
fs.mkdirSync(path.join(root, "artifacts"), { recursive: true });
for (const [name, c] of Object.entries(artifacts))
  fs.writeFileSync(path.join(root, "artifacts", name + ".json"),
    JSON.stringify({ abi: c.abi, bytecode: "0x" + c.evm.bytecode.object }, null, 2));
console.log("compiled:", Object.keys(artifacts).join(", "), "(evm: shanghai)");
