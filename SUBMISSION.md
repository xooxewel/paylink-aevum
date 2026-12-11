# DoraHacks submission draft — Aevum Builder Challenge #1

Submit at: https://dorahacks.io/hackathon/qday
Deadline: 11 Dec 2026, 08:00 UTC (14:00 Asia/Dhaka). Late submissions are not accepted.

## Title
PayLink — escrow payment links for small sellers

## Tagline
Share a link, get paid into escrow, deliver, get released. tUSD8 payment links that
protect both the buyer and the small seller on Aevum.

## Description
Small sellers who take orders over Facebook, Telegram or WhatsApp — like a print shop
taking a visiting-card order — have no safe way to take an advance. Buyers won't pay a
stranger upfront; sellers won't print before payment; cash on delivery leaves the seller
holding the loss when a parcel is refused.

PayLink turns an order into a shareable payment link backed by on-chain escrow on QDay
Aevum testnet. The seller creates a link with an amount in tUSD8, an order memo (hashed
on-chain so the buyer can verify it matches the agreed order) and a deadline. The buyer
opens the link, checks the amount and memo, and pays into the PayLinkEscrow contract.
The seller delivers and marks the link delivered; the buyer confirms receipt and the
escrow releases. If the seller never delivers by the deadline, the buyer reclaims in
full. If the buyer goes silent after delivery, the seller claims after the deadline.
The seller can refund any time before release, and unpaid links can be cancelled.

The whole app is one static HTML file (ethers.js via CDN) that runs from any static host:
connect wallet, auto-add/switch to Aevum testnet (44005), create a link, share it, and
both sides get role-aware actions on the same page. The contract is a single
reentrancy-guarded Solidity file with an event for every state transition, compiled for
the Shanghai EVM, with 17 passing local tests covering the happy path, refund, expiry
reclaim, seller claim, double-pay and wrong-actor rejection.

## Tech stack
Solidity 0.8.26 (Shanghai EVM), tUSD8 (ERC-20, 6 decimals), ethers.js v6, single-file
static frontend, Node.js deploy/e2e scripts, ganache local tests.

## Links
- GitHub repo: https://github.com/xooxewel/paylink-aevum
- Live demo: https://cdn.statically.io/gh/xooxewel/paylink-aevum/main/web/index.html
  (served from the public repo via CDN because the account's GitHub Pages user
  site carries a custom domain that redirects project pages)
- Escrow contract (Aevum testnet 44005): 0x27E53307E858E1067Be798d90FF429f646a73f94
  Explorer: https://explorer-test.qday.info/address/0x27E53307E858E1067Be798d90FF429f646a73f94
- Deploy tx: https://explorer-test.qday.info/tx/0xfe1069f11ae0b740cbcfec42acf6611c6473841386371c7c102d1b1e603a75a6
- Demo flow txs (1 tUSD8 link, id 1, final status Released):
  - createLink: https://explorer-test.qday.info/tx/0x8e2d6200bf8de33773079370163db19686b844be1bd8e7aa5a598e240c1c8477
  - approve: https://explorer-test.qday.info/tx/0x1f32967f9828be438fd620094bec7413f13013a08a4329fdd46b493191d210f5
  - pay: https://explorer-test.qday.info/tx/0xb14cfa4c5fefb42705ebe67cce7791bad3c73c9f9ebbc2bc424f8b071707323d
  - markDelivered: https://explorer-test.qday.info/tx/0x97a97551dab407d518778d994b1130587156bf523e60c7df5015257e47bf9842
  - confirmRelease: https://explorer-test.qday.info/tx/0x84b7abc2c7aae2616e7d5cd51d2739158c09335768b64d05632cfb2dbc2152b6
- Exact deployed commit: https://github.com/xooxewel/paylink-aevum/commit/caa7cf9f8a7fb485620821fc4bfaef86dac6b096

## Checklist (from the official starter kit)
- [ ] Submitted before 11 Dec 2026 08:00 UTC
- [x] Repo public, opens logged-out, MIT license
- [x] No private keys / .env in repo or history
- [x] Demo link works without logging in
- [x] Contract + payments on Aevum testnet 44005, tx hashes listed
- [x] Solo entry — team member registered on DoraHacks
