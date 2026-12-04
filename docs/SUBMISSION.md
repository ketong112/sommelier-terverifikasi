# Submission draft — Concordium Trusted Agents Hackathon (Encode Club)

Project: **Verified Sommelier** — repo: https://github.com/ketong112/sommelier-terverifikasi
Display name everywhere: **ardi ketong**. Deadline: 9 Dec 2026 23:59 UTC (10 Dec 06:59 WIB).

## What was built (one sentence)

A verified AI sommelier that proves the buyer is 18+ with a zero-knowledge Concordium ID
proof (storing no personal data), shows its Verified by Concordium badge, and sells a
premium wine recommendation for 1 CCD over x402 — with the network fee sponsored, so the
buyer never needs CCD for gas.

## How it works (the demo flow)

1. The visitor opens the web app and the sommelier greets them.
2. **Age gate** — they connect Concordium Wallet (testnet) and the wallet builds a ZK ID
   proof of age 18+. The server verifies the proof against the testnet node and returns
   only *verified / not verified*. Nothing personal is stored — the UI says so explicitly.
   A second test identity (age 16) is refused by the wallet itself: no proof can be built.
3. **Agent badge** — the page shows "Verified by Concordium", the Agent Card
   (`/.well-known/agent-card.json`), the registry contract on CCDExplorer, and a
   "Verify this card" button that checks the badge live (card hash vs the on-chain anchor).
4. **Checkout** — the app requests the recommendation without paying and shows the live
   **402 Payment Required** (1 CCD, exact scheme, testnet). The visitor pays 1 CCD from
   the wallet; the facilitator sponsors the fee. The server verifies the transaction on
   chain, then serves the recommendation + pick-up reservation.
5. **Demo mode** — a labelled SIMULATION toggle runs the whole flow with mock data for
   judges without a wallet. It is never presented as real.

## Concordium components used (depth of integration)

- **Verify and Access / Concordium ID** — the age gate is the product's core, not a
  garnish: without the proof there is no sale. Pattern from Concordium's
  `simpleAgeVerification` / `gallery` examples.
- **Agent Registry + Verified by Concordium badge (CIS-8004)** — the agent is a
  registered on-chain identity (NFT with Agent Card + metadata hash); anyone can verify
  it via `verify_agent_card` or CCDExplorer. Registration via the hosted MCP server
  (`build_agent_card` → `build_register` → `verify_agent_card`).
- **x402 payments (exact scheme, 1 CCD)** — the paid endpoint is wrapped by
  `@x402/express` with an **in-process facilitator** (`@x402/concordium`); programmatic
  buyers pay with `wrapFetchWithPayment` (see `scripts/pay-demo.ts`).
- **Sponsored transactions (Protocol 10)** — the facilitator co-signs as sponsor, so
  the buyer pays no gas. The browser checkout uses the wallet's
  `sendSponsoredTransaction` for the same reason (see "Honest limitations").

## Links for the submission form

- Repo: https://github.com/ketong112/sommelier-terverifikasi
- Live demo: https://ketong112.github.io/sommelier-terverifikasi/
- Agent Card: https://ketong112.github.io/sommelier-terverifikasi/.well-known/agent-card.json
- CCDExplorer (registry contract, testnet): https://ccdexplorer.io/testnet/contract/12802/0
- CCDExplorer (payment tx): <fill in after first live payment>
- Demo video (≤ 3 min): <fill in — script in demo/script-3-menit.md>

## Path to production (credible, honest)

- **Merchant precedent:** Armenian Wine Cellar already sells wine with Concordium
  verification + payment via a WooCommerce plugin. This project is the same idea as a
  standalone trusted agent: the cellar keeps its catalogue, the agent handles age-gating
  and payment, and the pick-up is fulfilled in person (where age is checked again).
- **Mainnet steps:** (1) real IDV identity via an Identity Provider (testnet identities
  are self-asserted — see limitations); (2) register the agent on mainnet (same MCP
  flow, same card); (3) a production facilitator with real sponsor funding + a PLT
  stablecoin price instead of 1 CCD (testnet demo uses native CCD because there is no
  universal public faucet for arbitrary PLT symbols); (4) hosted verifier with full
  cryptographic ZK re-verification of ID proofs.
- **What it needs to be real:** a cellar partner, a mainnet facilitator, and the
  Concordium 75M CCD Grants Program as a possible next step — the grant is for projects
  with real usage, which a live cellar integration would demonstrate.

## Honest limitations (stated in the UI and here)

1. **Testnet age is self-asserted.** Test identities need no documents, so the demo
   proves the *mechanism*, not a real-world age check. Mainnet needs IDV via an IDP.
2. **Browser wallet x402 signing.** The Concordium browser wallet cannot sign a raw
   transaction digest (its `signMessage` prepends bytes so a message can never be a
   transaction), so the standard `@x402/concordium` client scheme — which needs an
   `AccountSigner.sign(digest)` — cannot be driven by the wallet. The browser checkout
   therefore uses `sendSponsoredTransaction` (server prepares a sponsor-signed transfer,
   the wallet signs as sender and submits, the server verifies the tx on chain). Same
   1 CCD, same sponsor, same on-chain settlement. Programmatic buyers use the standard
   `wrapFetchWithPayment` flow.
3. **Server-side ZK re-verification** of the ID proof (as the Rust gallery verifier
   does) is not re-implemented in TypeScript; the server verifies challenge binding,
   statement match, and the account's existence on the testnet node.
4. **No real wine is sold.** The order is a pick-up reservation for the demo cellar;
   the paid good is the recommendation itself (1 CCD).
