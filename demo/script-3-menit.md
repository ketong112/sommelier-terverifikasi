# Demo video script — 3 minutes max

Narration in English (per VO rule: English text → English VO). Screen recording only,
no camera. Show the real flow wherever possible; use demo mode ONLY for the parts that
need no wallet, and say so on screen.

## 0:00–0:20 — The problem (talking head over the app, or title cards)

- "Selling wine online has two trust problems: is the buyer really 18+, and is the
  seller really who it claims to be?"
- "This is Verified Sommelier — a Concordium Trusted Agent that solves both, without
  storing anyone's personal data."

## 0:20–1:00 — Age gate (live, wallet)

- Open the app. Click **"Prove your age with Concordium Wallet"**.
- Wallet pops up; approve the ID proof. Show the green "Age verified" state.
- Say: "The wallet proved I'm over 18 with a zero-knowledge proof. The server learned
  only yes or no — no birth date, no name, nothing stored."
- (Optional, if a second test identity is ready) Switch to the under-18 test identity,
  show the wallet refusing / the server rejecting. "Under 18? No proof can even be built."

## 1:00–1:35 — The badge (live)

- Scroll to the agent card section. Point at "Verified by Concordium".
- Click **"Verify this card"** — show the live result (badge valid, card hash matches
  the on-chain anchor).
- Click through to CCDExplorer: the CIS-8004 registry contract (index 12802, testnet).
- Say: "Anyone can check this agent before trusting it — that's the whole point of the
  registry."

## 1:35–2:30 — Payment (live, wallet)

- Fill in dish "grilled salmon", occasion "date night".
- Click **"Check the price"** — show the **402 Payment Required** response: 1 CCD, exact
  scheme, Concordium testnet.
- Click **"Pay 1 CCD with wallet"** — approve the transfer in the wallet.
- Say: "The network fee is sponsored by the facilitator — I paid the 1 CCD price and
  no gas. I never needed CCD for fees."
- The recommendation appears: Bourgogne Pinot Noir, reason, score, reservation reference.
- Click the payment tx link to CCDExplorer — show the finalized 1 CCD transfer.

## 2:30–2:55 — Demo mode + what is real

- Toggle **Demo mode** on: "Judges without a wallet can walk the same flow — clearly
  labelled SIMULATION, never faked as real."
- Title card: components used — Verify and Access · Agent Registry + badge · x402 ·
  sponsored transactions.

## 2:55–3:00 — Close

- "Verified Sommelier — age proven in private, agent proven on chain, paid in one CCD."
- Show repo URL on screen: github.com/ketong112/sommelier-terverifikasi

## Checklist before recording

- [ ] Wallet on testnet, funded from faucet, identity age 18+ (and ideally a second
      identity under 18 for the refusal shot)
- [ ] Agent registered (badge + token ID in .env, redeployed) — otherwise the badge
      section honestly shows "pending registration"
- [ ] Facilitator env set on the server (or the payment section shows the honest
      "not configured" 402 — do NOT fake a payment)
- [ ] Server + web app running; CCDExplorer links ready
- [ ] Keep it under 3:00 — cut the refusal shot first if running long
