/**
 * Verified Sommelier — Express app (no listen).
 *
 * The app lives here so the same code runs two ways:
 *   - long-running process: src/index.ts imports it and calls listen()
 *   - Vercel serverless: api/index.ts exports it as the function handler
 *
 * Endpoints:
 *   GET  /api/health                     liveness + configuration state
 *   GET  /api/agent                      agent badge / registration state
 *   GET  /api/verify-age/challenge       fresh challenge for an age proof
 *   GET  /api/verify-age/statement       the age-18 statement to prove
 *   POST /api/verify-age                 verify an ID proof -> { verified }
 *   POST /api/recommend                  x402-protected (1 CCD) recommendation
 *   POST /api/checkout/prepare           sponsor-signed transfer for the wallet
 *   POST /api/checkout/claim             verify a wallet-submitted payment tx
 *   POST /api/register/prepare           sponsor-signed CIS-8004 register tx for the owner
 *   GET  /api/registry/verify/:badge     live badge verification (REST twin)
 *
 * Privacy: this server stores NO personal data. Age checks return only a
 * boolean. Payment claims store only transaction hashes (in memory).
 */
import express, { type NextFunction, type Request, type Response } from 'express';
import { checkTransaction } from './chain.js';
import { config, facilitatorConfigured } from './config.js';
import { checkBadge, health as registryHealth, verifyAgentCardRest } from './registry.js';
import { prepareSponsoredRegister } from './register.js';
import { recommend, recommendOne, type RecommendationRequest } from './sommelier.js';
import { issueChallenge, statementForClient, verifyAge } from './verifier.js';
import { PRICE_MICRO_CCD, X402_NETWORK, prepareSponsoredTransfer, recommendPaymentMiddleware } from './x402.js';

const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS: the web app is the only browser client.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', config.webOrigin);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-PAYMENT, PAYMENT-SIGNATURE');
  res.setHeader('Access-Control-Expose-Headers', 'PAYMENT-REQUIRED, PAYMENT-RESPONSE');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

function publicAgentState() {
  const registered = Boolean(config.agentTokenId && config.agentBadge);
  return {
    name: 'Verified Sommelier',
    displayName: 'ardi ketong',
    network: 'testnet',
    status: registered ? 'registered' : 'pending registration',
    tokenId: config.agentTokenId || null,
    badge: config.agentBadge || null,
    cardUrl: config.agentCardUrl || null,
    explorerBase: config.explorerBase,
    registryContract: {
      index: config.registryContractIndex,
      subindex: config.registryContractSubindex,
    },
  };
}

app.get('/api/health', async (_req, res) => {
  res.json({
    ok: true,
    service: 'verified-sommelier-server',
    network: 'testnet',
    facilitatorConfigured: facilitatorConfigured(),
    registryReachable: await registryHealth(),
    agent: publicAgentState(),
  });
});

app.get('/api/agent', (_req, res) => {
  res.json(publicAgentState());
});

// --- Age verification ---

app.get('/api/verify-age/challenge', (_req, res) => {
  res.json(issueChallenge());
});

app.get('/api/verify-age/statement', (_req, res) => {
  res.json(statementForClient());
});

app.post('/api/verify-age', async (req, res) => {
  const { accountAddress, challenge, presentation } = req.body as {
    accountAddress?: string;
    challenge?: string;
    presentation?: unknown;
  };
  const result = await verifyAge({
    accountAddress: accountAddress ?? '',
    challenge: challenge ?? '',
    presentation: presentation as never,
  });
  // Only a boolean leaves this endpoint. No attributes, no identity data.
  res.json({ verified: result.verified, reason: result.verified ? undefined : result.reason });
});

// --- x402-protected recommendation (programmatic buyers) ---

const payment = recommendPaymentMiddleware();

app.post('/api/recommend', payment, (req, res) => {
  const body = (req.body ?? {}) as RecommendationRequest;
  const { recommendation, order } = recommendOne(body);
  const paymentResponse = res.getHeader('PAYMENT-RESPONSE');
  res.json({
    recommendations: recommend(body),
    topPick: recommendation,
    order,
    payment: {
      network: X402_NETWORK,
      priceMicroCcd: PRICE_MICRO_CCD.toString(),
      asset: 'CCD',
      settledVia: 'x402 exact scheme (in-process facilitator, fee sponsored)',
      responseHeader: typeof paymentResponse === 'string' ? paymentResponse : undefined,
    },
  });
});

// --- Browser wallet checkout: prepare + claim ---

app.post('/api/checkout/prepare', async (req, res) => {
  if (!facilitatorConfigured()) {
    res.status(503).json({
      error: 'facilitator_not_configured',
      detail: 'Set MERCHANT_ACCOUNT_ADDRESS, FACILITATOR_SPONSOR_ADDRESS and FACILITATOR_PRIVATE_KEY (testnet) to enable wallet checkout.',
    });
    return;
  }
  const { sender } = req.body as { sender?: string };
  if (!sender || typeof sender !== 'string') {
    res.status(400).json({ error: 'missing_sender' });
    return;
  }
  try {
    const prepared = await prepareSponsoredTransfer(sender);
    res.json(prepared);
  } catch (error) {
    res.status(502).json({ error: 'prepare_failed', detail: String(error) });
  }
});

/** Transaction hashes already used to claim a recommendation (in-memory). */
const claimedTxHashes = new Set<string>();

app.post('/api/checkout/claim', async (req, res) => {
  const { txHash, sender, dish, occasion, style, maxPriceEur } = req.body as {
    txHash?: string;
    sender?: string;
  } & RecommendationRequest;
  if (!txHash || typeof txHash !== 'string' || !sender || typeof sender !== 'string') {
    res.status(400).json({ error: 'missing_txHash_or_sender' });
    return;
  }
  if (claimedTxHashes.has(txHash)) {
    res.status(409).json({ error: 'tx_already_claimed' });
    return;
  }
  let check;
  try {
    check = await checkTransaction(txHash);
  } catch (error) {
    res.status(502).json({ error: 'chain_lookup_failed', detail: String(error) });
    return;
  }
  if (check.status !== 'finalized') {
    res.status(402).json({ error: 'tx_not_finalized', status: check.status });
    return;
  }
  if (check.rejectReason) {
    res.status(402).json({ error: 'tx_failed_on_chain', reason: check.rejectReason });
    return;
  }
  if (check.sender !== sender) {
    res.status(403).json({ error: 'tx_sender_mismatch' });
    return;
  }
  if (check.recipient !== config.merchantAccountAddress) {
    res.status(403).json({ error: 'tx_recipient_mismatch' });
    return;
  }
  if (check.amountMicroCcd !== PRICE_MICRO_CCD.toString()) {
    res.status(402).json({
      error: 'tx_amount_mismatch',
      expectedMicroCcd: PRICE_MICRO_CCD.toString(),
      gotMicroCcd: check.amountMicroCcd ?? null,
    });
    return;
  }
  claimedTxHashes.add(txHash);
  const { recommendation, order } = recommendOne({ dish, occasion, style, maxPriceEur });
  res.json({
    recommendations: recommend({ dish, occasion, style, maxPriceEur }),
    topPick: recommendation,
    order,
    payment: {
      network: X402_NETWORK,
      priceMicroCcd: PRICE_MICRO_CCD.toString(),
      asset: 'CCD',
      txHash,
      explorerUrl: `${config.explorerBase}/transaction/${txHash}`,
      settledVia: 'wallet sponsored transfer (facilitator paid the fee)',
    },
  });
});

// --- Owner agent registration: prepare the sponsored register tx ---

app.post('/api/register/prepare', async (req, res) => {
  if (!facilitatorConfigured()) {
    res.status(503).json({
      error: 'facilitator_not_configured',
      detail: 'Set MERCHANT_ACCOUNT_ADDRESS, FACILITATOR_SPONSOR_ADDRESS and FACILITATOR_PRIVATE_KEY (testnet) to enable agent registration.',
    });
    return;
  }
  const { sender } = req.body as { sender?: string };
  if (!sender || typeof sender !== 'string') {
    res.status(400).json({ error: 'missing_sender' });
    return;
  }
  if (sender !== config.ownerAccountAddress) {
    res.status(403).json({ error: 'sender_not_owner' });
    return;
  }
  try {
    const prepared = await prepareSponsoredRegister(sender);
    res.json(prepared);
  } catch (error) {
    res.status(502).json({ error: 'prepare_failed', detail: String(error) });
  }
});

// --- Live badge verification (used by the UI "verify this card" button) ---

app.get('/api/registry/verify/:badge', async (req, res) => {
  const badge = req.params.badge;
  try {
    const [check, verify] = await Promise.all([checkBadge(badge), verifyAgentCardRest(badge)]);
    res.json({ badge, check, verify });
  } catch (error) {
    res.status(502).json({ error: 'registry_lookup_failed', detail: String(error) });
  }
});

// --- Errors ---

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  res.status(500).json({ error: 'internal_error' });
});

/** Public agent state (also used by the listen log line in index.ts). */
export { publicAgentState };

export default app;
