# PayLink — escrow payment links for small sellers

**Built for Aevum Builder Challenge #1 (QDay) on DoraHacks.**
One working stablecoin payment flow with **tUSD8** on **QDay Aevum testnet (chain 44005)**.

## The problem

Small sellers who take orders over Facebook, Telegram or WhatsApp — a print shop taking a
visiting-card order, for example — have no safe way to take an advance. The buyer will not
pay a stranger upfront; the seller will not print before payment. Cash on delivery pushes
all the risk onto the seller, and a refused parcel means the printing cost is lost.

## The solution

PayLink turns an order into a shareable payment link backed by on-chain escrow:

1. **Seller creates a link** — amount in tUSD8, order memo, deadline. The memo is hashed
   on-chain (`keccak256`), so the buyer can verify the link matches the agreed order.
2. **Buyer opens the link** (`?id=…&memo=…`), checks amount + memo, approves tUSD8 and
   pays into the escrow contract. The seller can see the money is locked, not promised.
3. **Seller delivers** (prints/ships) and marks the link delivered.
4. **Buyer confirms receipt** — escrow releases the tUSD8 to the seller.

Safety valves, all enforced by the contract:

- Seller misses the deadline without delivering → **buyer reclaims** in full.
- Buyer goes silent after delivery + deadline → **seller claims**.
- Seller can **refund** any time before release; unpaid links can be **cancelled**.
- Nobody else can move the funds. Every transition emits an event.

State machine: `Created → Paid → Released / Refunded` (or `Created → Cancelled`).

## Architecture

| Piece | What |
|---|---|
| `contracts/PayLinkEscrow.sol` | The escrow. One contract, one token (tUSD8), reentrancy-guarded, checks-effects-interactions, Shanghai EVM. |
| `web/index.html` | The whole app: one static file, ethers.js via CDN. Runs on any static host; also works opened locally. Connects an injected wallet, adds/switches to Aevum testnet, creates links, and shows role-aware actions (pay / mark delivered / confirm / refund / reclaim). |
| `scripts/deploy.js` | Deploys the escrow to Aevum testnet from a throwaway testnet wallet. |
| `scripts/e2e.js` | Runs the full create → approve → pay → deliver → release flow with two throwaway wallets and prints every tx hash. |
| `test/paylink.test.js` | 17 local tests (ganache + a mock tUSD8): happy path, refund, expiry reclaim, seller claim, double-pay rejection, wrong-actor rejection, cancel, zero-amount rejection. |

## Network

| Item | Value |
|---|---|
| Network | QDay Aevum Testnet |
| Chain ID | `44005` (`0xABE5`) |
| RPC | `https://rpc-test.qday.info` |
| Explorer | https://explorer-test.qday.info |
| Gas token | tQDAY (18 decimals) |
| tUSD8 | `0x456569838f1d43009A91ebA4263147Afd7233483` (6 decimals) |
| PayLinkEscrow | [`0x27E53307E858E1067Be798d90FF429f646a73f94`](https://explorer-test.qday.info/address/0x27E53307E858E1067Be798d90FF429f646a73f94) |

Test tokens: QDay Discord `#verify` → `/faucet <address>` gives **1 tQDAY + 5 tUSD8**
(once per Discord account and per address). The web faucet at https://faucet.qday.info
gives 5 tQDAY but requires a small Ethereum mainnet balance on the recipient.

> Explorer contract verification is not working yet on Aevum testnet (per the official
> starter kit), so this README links the deployed address, the exact commit and the
> transaction hashes instead.

## Run it

```bash
npm install
npm test          # compile (Shanghai) + 17 local tests
```

Live demo: https://cdn.statically.io/gh/xooxewel/paylink-aevum/main/web/index.html
(served from this public repo via CDN because the account's GitHub Pages user
site carries a custom domain that redirects project pages).

Try the demo: open the live demo above (or `web/index.html` locally) in a browser
with MetaMask/Bitget Wallet, connect, and it will add/switch to Aevum testnet.
Create a link, open it in a second wallet, pay, mark delivered from the seller
wallet, confirm from the buyer wallet.

Deploy your own escrow (throwaway testnet wallet only — never a real key):

```bash
DEPLOYER_PRIVATE_KEY=0x... npm run deploy   # prints address, writes deployments/aevum-testnet.json
# then set ESCROW in web/index.html to the printed address
SELLER_PRIVATE_KEY=0x... BUYER_PRIVATE_KEY=0x... ESCROW=0x... npm run e2e
```

## On-chain evidence

Deployed and exercised on QDay Aevum testnet (chain 44005) on 11 Dec 2026.
Demo flow: seller creates a 1 tUSD8 link ("Demo order: 500 visiting cards"),
buyer approves + pays into escrow, seller marks delivered, buyer confirms
release. Final link status: **Released**; seller balance 3 → 4 tUSD8,
buyer 2 → 1 tUSD8, escrow 0.

| Step | Transaction |
|---|---|
| Deploy PayLinkEscrow | [`0xfe1069f1…3a75a6`](https://explorer-test.qday.info/tx/0xfe1069f11ae0b740cbcfec42acf6611c6473841386371c7c102d1b1e603a75a6) (block 5375303) |
| createLink (id 1, 1 tUSD8) | [`0x8e2d6200…c8477`](https://explorer-test.qday.info/tx/0x8e2d6200bf8de33773079370163db19686b844be1bd8e7aa5a598e240c1c8477) |
| approve tUSD8 | [`0x1f32967f…210f5`](https://explorer-test.qday.info/tx/0x1f32967f9828be438fd620094bec7413f13013a08a4329fdd46b493191d210f5) |
| pay (into escrow) | [`0xb14cfa4c…323d`](https://explorer-test.qday.info/tx/0xb14cfa4c5fefb42705ebe67cce7791bad3c73c9f9ebbc2bc424f8b071707323d) |
| markDelivered | [`0x97a97551…9842`](https://explorer-test.qday.info/tx/0x97a97551dab407d518778d994b1130587156bf523e60c7df5015257e47bf9842) |
| confirmRelease | [`0x84b7abc2…2152b6`](https://explorer-test.qday.info/tx/0x84b7abc2c7aae2616e7d5cd51d2739158c09335768b64d05632cfb2dbc2152b6) |

Escrow contract: https://explorer-test.qday.info/address/0x27E53307E858E1067Be798d90FF429f646a73f94
Deployment record: `deployments/aevum-testnet.json`.

## License

MIT. Built from scratch for this challenge; network parameters and the submission
checklist follow the official Aevum starter kit docs (https://aevum-starter-kit.vercel.app/docs).
