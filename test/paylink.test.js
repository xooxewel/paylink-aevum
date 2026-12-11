const { ethers } = require("ethers");
const ganache = require("ganache");
const esc = require("../artifacts/PayLinkEscrow.json");
const mock = require("../artifacts/MockUSD8.json");
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? "PASS" : "FAIL"), name); };
async function reverts(name, p) { try { await (await p).wait(); ok(name, false); } catch { ok(name, true); } }

(async () => {
  const server = ganache.server({ logging: { quiet: true },
    wallet: { mnemonic: "test test test test test test test test test test test junk" } });
  await server.listen(0);
  const provider = new ethers.JsonRpcProvider(`http://127.0.0.1:${server.address().port}`);
  const [seller, buyer, stranger] = await Promise.all([0, 1, 2].map(i => provider.getSigner(i)));
  const sAddr = await seller.getAddress(), bAddr = await buyer.getAddress();
  const token = await (await new ethers.ContractFactory(mock.abi, mock.bytecode, seller).deploy()).waitForDeployment();
  const paylink = await (await new ethers.ContractFactory(esc.abi, esc.bytecode, seller).deploy(await token.getAddress())).waitForDeployment();
  
function wrap(c) {
  return new Proxy(c, { get(t, p) {
    if (p === "connect") return s => wrap(t.connect(s));
    const v = t[p];
    if (typeof v === "function" && t.interface && t.interface.hasFunction && t.interface.hasFunction(p)
        && t.interface.getFunction(p).stateMutability !== "view")
      return (...a) => v(...a, { gasLimit: 500000 });
    return typeof v === "function" ? v.bind(t) : v;
  }});
}
  const tokenW = wrap(token), paylinkW = wrap(paylink);
  const AMT = 25_000000n; // 25 tUSD8
  await (await tokenW.mint(bAddr, 100_000000n)).wait();
  const now = (await provider.getBlock("latest")).timestamp;
  const memo = ethers.keccak256(ethers.toUtf8Bytes("500 visiting cards"));

  // create + pay + deliver + release (happy path)
  let tx = await paylinkW.connect(seller).createLink(AMT, memo, now + 3600);
  let rc = await tx.wait();
  const id1 = 1n;
  ok("createLink emits + stores", (await paylink.getLink(id1)).status === 1n);
  await reverts("pay without approval reverts", paylinkW.connect(buyer).pay(id1));
  await (await tokenW.connect(buyer).approve(await paylink.getAddress(), AMT)).wait();
  await reverts("seller cannot pay own link", paylinkW.connect(seller).pay(id1));
  await (await paylinkW.connect(buyer).pay(id1)).wait();
  ok("escrow holds funds", (await token.balanceOf(await paylink.getAddress())) === AMT);
  await reverts("double-pay rejected", paylinkW.connect(buyer).pay(id1));
  await reverts("stranger cannot mark delivered", paylinkW.connect(stranger).markDelivered(id1));
  await reverts("seller cannot confirm release", paylinkW.connect(seller).confirmRelease(id1));
  await (await paylinkW.connect(seller).markDelivered(id1)).wait();
  const before = await token.balanceOf(sAddr);
  await (await paylinkW.connect(buyer).confirmRelease(id1)).wait();
  ok("release pays seller exact amount", (await token.balanceOf(sAddr)) - before === AMT);
  ok("status Released", (await paylink.getLink(id1)).status === 3n);

  // refund path
  await (await paylinkW.connect(seller).createLink(AMT, memo, now + 3600)).wait();
  await (await tokenW.connect(buyer).approve(await paylink.getAddress(), AMT)).wait();
  await (await paylinkW.connect(buyer).pay(2n)).wait();
  await reverts("buyer cannot refund", paylinkW.connect(buyer).refund(2n));
  const bBefore = await token.balanceOf(bAddr);
  await (await paylinkW.connect(seller).refund(2n)).wait();
  ok("refund returns funds to buyer", (await token.balanceOf(bAddr)) - bBefore === AMT);

  // expiry reclaim (seller never delivers)
  await (await paylinkW.connect(seller).createLink(AMT, memo, now + 60)).wait();
  await (await tokenW.connect(buyer).approve(await paylink.getAddress(), AMT)).wait();
  await (await paylinkW.connect(buyer).pay(3n)).wait();
  await reverts("reclaim before expiry rejected", paylinkW.connect(buyer).reclaimExpired(3n));
  await provider.send("evm_increaseTime", [3600]); await provider.send("evm_mine", []);
  const b2 = await token.balanceOf(bAddr);
  await (await paylinkW.connect(buyer).reclaimExpired(3n)).wait();
  ok("expiry reclaim returns funds", (await token.balanceOf(bAddr)) - b2 === AMT);

  // delivered + buyer silent -> seller claims after expiry; cancel unpaid
  const t2 = (await provider.getBlock("latest")).timestamp;
  await (await paylinkW.connect(seller).createLink(AMT, memo, t2 + 60)).wait();
  await (await tokenW.connect(buyer).approve(await paylink.getAddress(), AMT)).wait();
  await (await paylinkW.connect(buyer).pay(4n)).wait();
  await (await paylinkW.connect(seller).markDelivered(4n)).wait();
  await reverts("buyer reclaim blocked once delivered", paylinkW.connect(buyer).reclaimExpired(4n));
  await provider.send("evm_increaseTime", [3600]); await provider.send("evm_mine", []);
  const s2 = await token.balanceOf(sAddr);
  await (await paylinkW.connect(seller).claimAfterExpiry(4n)).wait();
  ok("seller claims after expiry when delivered", (await token.balanceOf(sAddr)) - s2 === AMT);
  await (await paylinkW.connect(seller).createLink(AMT, memo, t2 + 9999)).wait();
  await (await paylinkW.connect(seller).cancel(5n)).wait();
  ok("cancel unpaid link", (await paylink.getLink(5n)).status === 5n);
  await reverts("zero amount rejected", paylinkW.connect(seller).createLink(0, memo, t2 + 9999));

  console.log(`\n${pass} passed, ${fail} failed`); await server.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
