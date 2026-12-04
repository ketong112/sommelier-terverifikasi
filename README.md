# Verified Sommelier — a Concordium Trusted Agent

A verified AI sommelier for the **Concordium Trusted Agents Hackathon** (Encode Club).
One page, one flow:

1. **Prove you are 18+** — your Concordium Wallet builds a zero-knowledge ID proof.
   **No personal data is stored** — not even your date of birth. The server only learns
   *yes* or *no*.
2. **Meet the agent** — it shows its **Verified by Concordium** badge (CIS-8004 Agent
   Registry) with a live "verify this card" check against the on-chain anchor.
3. **Pay 1 CCD** — the premium recommendation is sold over **x402** (exact scheme,
   Concordium testnet). The network fee is **sponsored** by the in-process facilitator,
   so the buyer never needs CCD for gas.
4. **Get the recommendation** — top 3 wines for your dish and occasion, plus a pick-up
   reservation. The sommelier is a static catalogue + pairing rules — no paid LLM.

> **Demo mode:** a clearly labelled SIMULATION toggle walks the whole flow with mock data,
> so judges can see it without installing a wallet. Nothing in demo mode is presented as
> a real on-chain result.

## Concordium components used

| Component | Where |
|---|---|
| Verify and Access / Concordium ID (age 18+ ZK proof) | `apps/web/src/lib/ageProof.ts`, `apps/server/src/verifier.ts` |
| Agent Registry + Verified by Concordium badge (CIS-8004) | `apps/server/src/registry.ts`, `apps/server/scripts/register-agent.ts`, `apps/web/public/.well-known/agent-card.json` |
| x402 payments, exact scheme, 1 CCD, sponsored fee | `apps/server/src/x402.ts`, `apps/server/scripts/pay-demo.ts` |
| Sponsored transactions (Protocol 10) | facilitator co-signs as sponsor in `x402.ts` / `prepareSponsoredTransfer` |

## Repo layout

```
sommelier-terverifikasi/
├── apps/web/      # Vite + React + TypeScript (one page, one flow)
├── apps/server/   # Node + Express + TypeScript
│   ├── src/       # app (Express routes), index (listen), x402, verifier,
│   │              # registry, sommelier, chain, config
│   ├── api/       # index.ts — Vercel serverless entrypoint (same app)
│   ├── vercel.json # rewrites /api/* to the serverless function
│   └── scripts/   # register-agent.ts (MCP), pay-demo.ts (x402 buyer)
├── docs/SUBMISSION.md        # Encode submission draft + path to production
└── demo/script-3-menit.md    # 3-minute demo video script
```

## Run it locally

```bash
npm install
cp .env.example .env        # fill in after the wallet steps below
npm run build --workspace=verified-sommelier-server
npm run start --workspace=verified-sommelier-server   # :3001
npm run dev --workspace=verified-sommelier-web        # :5173 (proxies /api to :3001)
```

Without any env configured the server still starts and `POST /api/recommend` answers
**402** (proving the paywall wiring) with a note that payment is not configured yet.

## Host the server on Vercel (free, no card)

Render was tried first and rejected: it requires a credit card on file even for its
free tier. Vercel's Hobby plan needs no card. The same Express app runs as one
serverless function (`apps/server/api/index.ts`, `vercel.json` rewrites `/api/*`
to it); `npm start` keeps working locally.

**Dashboard settings** (import the repo, or add the project to the existing
Vercel account — the GitHub app may need installing for this repo):

| Setting | Value |
|---|---|
| Root Directory | `apps/server` |
| Framework Preset | Other |
| Build Command | `npm run build` |
| Output Directory | `dist` — REQUIRED, even though this is a functions-only project: leaving it empty fails the deploy with `STATIC_BUILD_NO_OUT_DIR`. |
| Install Command | default (`npm install`) |
| Node version | `>=22` (from `apps/server/package.json` engines; or set `NODE_VERSION=22`) |

Side effect of the required `dist` output directory: the compiled server is
served statically — `GET /` returns `dist/index.js` (JavaScript, not a page).
Harmless for the demo: the bundle holds no secrets (all config comes from env
vars), but that is why the project root is not a landing page.

**Environment variables** (same values as `.env.example`; `FACILITATOR_PRIVATE_KEY`
is entered by the owner in the dashboard, never committed):

- `NODE_VERSION=22`
- `OWNER_ACCOUNT_ADDRESS`, `MERCHANT_ACCOUNT_ADDRESS` (testnet accounts)
- `AGENT_CARD_URL=https://ketong112.github.io/sommelier-terverifikasi/.well-known/agent-card.json`
- `WEB_ORIGIN=https://ketong112.github.io` — the bare Pages origin, no path:
  the browser's `Origin` is exactly this, so a value with a path would fail CORS.
- `FACILITATOR_SPONSOR_ADDRESS` (testnet sponsor account)
- `FACILITATOR_PRIVATE_KEY` (owner enters it; testnet faucet funds only)
- Defaults cover the rest (`CONCORDIUM_GRPC_HOST`, `MCP_ENDPOINT`, `X402_NETWORK`,
  `X402_PRICE_CCD=1`, `AGE_STATEMENT_MIN=18`); `AGENT_TOKEN_ID` / `AGENT_BADGE`
  stay empty until registration (README step 4).

**Point the Pages frontend at it.** The web app reads its API base from
`VITE_API_BASE_URL` at build time (`apps/web/src/lib/apiBase.ts`; unset means
relative `/api`, which is what local dev uses via the Vite proxy). After the
Vercel URL exists, rebuild + redeploy the Pages site with it set:

```bash
VITE_API_BASE_URL=https://<name>.vercel.app npm run build:web
# then deploy apps/web/dist to the gh-pages branch as before
```

**Serverless caveats (Hobby plan, 10s function limit):**

- Cold starts take a few seconds on the first request after idle.
- Age challenges and claimed-tx hashes live in memory per instance. The
  challenge → verify round-trip normally hits the same warm instance seconds
  later, but after a cold start between the two calls verify fails with
  `bad_or_expired_challenge` and the user just retries once.
- Endpoints that call the testnet node / MCP server (`/api/verify-age`,
  `/api/checkout/*`, `/api/recommend`, `/api/registry/verify/*`) can exceed
  10s on a slow network — the gRPC client timeout is 15s, so a very slow
  node returns a platform 504 instead of a clean JSON error. `/api/health`
  is bounded to 5s for the registry check. The challenge endpoint itself is
  purely local (random bytes) and always fast.

## What the user (owner) still has to do — wallet steps

These steps need the owner's hands and the Concordium Wallet for Web. **Never share a
seed phrase with anyone, including this agent.**

1. **Install the wallet** — Concordium Wallet for Web (Chrome Web Store), switch it to
   **Testnet**, create an identity from **"Concordium testnet IP"** (no documents needed
   on testnet), create an account, then get free test CCD: in the wallet, account →
   Activity → **Request CCD** (20,000 CCD).
2. **Fill `.env`** (server): `OWNER_ACCOUNT_ADDRESS` + `MERCHANT_ACCOUNT_ADDRESS` (can be
   the same testnet account) + `AGENT_CARD_URL` (public URL where the web app is deployed).
3. **Deploy the web app** (Netlify free / GitHub Pages) so the Agent Card URL serves the
   exact bytes written by the register script.
4. **Register the agent — one click on the live site (no server needed):** open the deployed
   web app, expand **“Owner: register this agent on-chain (testnet)”** at the bottom of the
   page, connect the owner wallet, check the transaction summary (registry contract 12802,
   `CIS-8004.register`, max energy 30000, card URL + metadata hash), and click
   **Register this agent**. The browser builds the transaction itself from the pinned
   parameters + the official CIS-8004 module schema (bundled in
   `apps/web/src/lib/agentRegistrySchema.ts`, verified to serialize to the exact MCP
   `build_register` bytes) and the wallet signs and submits it — you pay the small network
   fee yourself (testnet CCD, at most 0.03 CCD). After finalization, look up the new agent
   NFT's token id and verify it:
   ```bash
   npm run register-agent --workspace=verified-sommelier-server -- --token-id <id>
   ```
   Expect `match: true`. Fill `AGENT_TOKEN_ID` + `AGENT_BADGE` in `.env` and redeploy.
   (The register script's payload-printing path still works as a manual fallback:
   run it without `--token-id` and sign the printed payload in the wallet.)
5. **Fund the facilitator sponsor account** — a second testnet account with faucet CCD,
   `FACILITATOR_SPONSOR_ADDRESS` + `FACILITATOR_PRIVATE_KEY` in server `.env` only.
   (Testnet faucet funds only; never a real key.)
6. **Verify end-to-end:** `scripts/pay-demo.ts` (programmatic x402 buyer, needs a funded
   testnet payer: `CCD_PAYER_ADDRESS` + `CCD_PAYER_PRIVATE_KEY`) and the browser flow
   with the wallet.

## Honest limitations (also in `docs/SUBMISSION.md`)

- **Testnet age is self-asserted.** Test identities need no documents, so the demo proves
  the *mechanism* (wallet refuses to build the proof under 18; server checks challenge
  binding + the account on the node). On mainnet the same flow is backed by a real IDV
  identity from an Identity Provider.
- **Browser wallet x402:** the wallet cannot sign a raw transaction digest (its
  `signMessage` prepends bytes precisely so a message can never be a transaction), so the
  standard `@x402/concordium` client scheme cannot be driven by the wallet. The browser
  checkout therefore uses the wallet's `sendSponsoredTransaction` flow (server prepares
  a sponsor-signed transfer, wallet signs as sender and submits, server verifies the tx
  on chain). Same 1 CCD, same sponsor, same settlement. Programmatic buyers use the
  standard `wrapFetchWithPayment` flow (`scripts/pay-demo.ts`).
- **Server-side ZK re-verification** of the ID proof (the check the Rust gallery verifier
  performs) is not re-implemented in TypeScript here; the server verifies challenge
  binding, statement match, and the account's existence on the testnet node.

## Links

- Encode programme: https://www.encodeclub.com/programmes/concordium-trusted-agents-hackathon
- Agent Registry MCP: https://agent-registry-mcp.concordium.com/
- CCDExplorer testnet: https://ccdexplorer.io/testnet
