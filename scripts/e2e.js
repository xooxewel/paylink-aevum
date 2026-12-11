// End-to-end demo flow on Aevum testnet with two throwaway wallets:
// seller creates a 1 tUSD8 link -> buyer approves + pays -> seller marks delivered
// -> buyer confirms release. Prints every tx hash for the submission.
// Usage: SELLER_PRIVATE_KEY=0x... BUYER_PRIVATE_KEY=0x... ESCROW=0x... node scripts/e2e.js
const { ethers } = require("ethers");
const art = require("../artifacts/PayLinkEscrow.json");
const RPC = process.env.AEVUM_RPC || "https://rpc-test.qday.info";
const TUSD8 = "0x456569838f1d43009A91ebA4263147Afd7233483";
const ERC20 = ["function approve(address,uint256) returns (bool)", "function balanceOf(address) view returns (uint256)"];

(async () => {
  const { SELLER_PRIVATE_KEY, BUYER_PRIVATE_KEY, ESCROW } = process.env;
  if (!SELLER_PRIVATE_KEY || !BUYER_PRIVATE_KEY || !ESCROW) { console.error("Set SELLER_PRIVATE_KEY, BUYER_PRIVATE_KEY, ESCROW"); process.exit(1); }
  const provider = new ethers.JsonRpcProvider(RPC);
  const seller = new ethers.Wallet(SELLER_PRIVATE_KEY, provider);
  const buyer = new ethers.Wallet(BUYER_PRIVATE_KEY, provider);
  const escrowS = new ethers.Contract(ESCROW, art.abi, seller);
  const escrowB = new ethers.Contract(ESCROW, art.abi, buyer);
  const tokenB = new ethers.Contract(TUSD8, ERC20, buyer);
  const amount = ethers.parseUnits("1", 6);
  const expiry = Math.floor(Date.now() / 1000) + 86400;
  const memoHash = ethers.keccak256(ethers.toUtf8Bytes("Demo order: 500 visiting cards"));

  let tx = await escrowS.createLink(amount, memoHash, expiry, { type: 0 });
  let rc = await tx.wait();
  let id; for (const l of rc.logs) { try { const p = escrowS.interface.parseLog(l); if (p?.name === "LinkCreated") id = p.args.id; } catch {} }
  console.log("createLink id", id.toString(), "tx", tx.hash);
  tx = await tokenB.approve(ESCROW, amount, { type: 0 }); await tx.wait();
  console.log("approve tx", tx.hash);
  tx = await escrowB.pay(id, { type: 0 }); await tx.wait();
  console.log("pay tx", tx.hash);
  tx = await escrowS.markDelivered(id, { type: 0 }); await tx.wait();
  console.log("markDelivered tx", tx.hash);
  tx = await escrowB.confirmRelease(id, { type: 0 }); await tx.wait();
  console.log("confirmRelease tx", tx.hash);
  console.log("Final status:", (await escrowS.getLink(id)).status.toString(), "(3 = Released)");
})().catch(e => { console.error(e.shortMessage || e.message); process.exit(1); });
