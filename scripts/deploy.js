// Deploy PayLinkEscrow to QDay Aevum testnet (44005).
// Usage: DEPLOYER_PRIVATE_KEY=0x... node scripts/deploy.js
// The key must be a throwaway testnet-only wallet funded with tQDAY (faucet).
const fs = require("fs"), path = require("path");
const { ethers } = require("ethers");
const art = require("../artifacts/PayLinkEscrow.json");
const RPC = process.env.AEVUM_RPC || "https://rpc-test.qday.info";
const TUSD8 = "0x456569838f1d43009A91ebA4263147Afd7233483";

(async () => {
  if (!process.env.DEPLOYER_PRIVATE_KEY) { console.error("Set DEPLOYER_PRIVATE_KEY (throwaway testnet wallet)"); process.exit(1); }
  const provider = new ethers.JsonRpcProvider(RPC);
  const net = await provider.getNetwork();
  if (net.chainId !== 44005n) { console.error("Wrong chain:", net.chainId); process.exit(1); }
  const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
  console.log("Deployer:", wallet.address, "tQDAY:", ethers.formatEther(await provider.getBalance(wallet.address)));
  const contract = await new ethers.ContractFactory(art.abi, art.bytecode, wallet).deploy(TUSD8, { type: 0 });
  const receipt = await contract.deploymentTransaction().wait();
  const address = await contract.getAddress();
  console.log("PayLinkEscrow:", address);
  console.log("Deploy tx:", receipt.hash, "block:", receipt.blockNumber);
  console.log("Explorer: https://explorer-test.qday.info/address/" + address);
  fs.mkdirSync(path.join(__dirname, "..", "deployments"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "deployments", "aevum-testnet.json"), JSON.stringify({
    network: "QDay Aevum Testnet", chainId: 44005, escrow: address, token: TUSD8,
    deployTx: receipt.hash, deployBlock: receipt.blockNumber, deployer: wallet.address
  }, null, 2));
  console.log("Saved deployments/aevum-testnet.json — now set ESCROW in web/index.html to", address);
})().catch(e => { console.error(e.shortMessage || e.message); process.exit(1); });
