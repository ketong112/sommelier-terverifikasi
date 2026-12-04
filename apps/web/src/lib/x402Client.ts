/**
 * Payment client.
 *
 * The recommendation endpoint is x402-protected (exact scheme, 1 CCD,
 * Concordium testnet, in-process facilitator that sponsors the fee).
 *
 * Why the browser checkout does NOT use wrapFetchWithPayment:
 * the @x402/concordium client scheme needs an AccountSigner that signs a
 * raw transaction digest, and the Concordium browser wallet deliberately
 * cannot do that — its signMessage prepends bytes so a message can never
 * be a transaction, and there is no sign-only transaction API. So the
 * wallet path below keeps the same economics (1 CCD, fee sponsored) with
 * the signing order the wallet API supports: the server prepares a
 * sponsor-signed transfer, the wallet signs as sender and submits it, and
 * the server verifies the transaction on chain before serving the
 * recommendation. The standard x402 client flow (wrapFetchWithPayment) is
 * what programmatic buyers use — see apps/server/scripts/pay-demo.ts.
 */
import { Transaction } from '@concordium/web-sdk';
import { API } from './apiBase.js';
import type { WalletApi } from './concordium.js';
import type { RecommendationRequest, RecommendationResult } from './types.js';

export interface PaymentRequired {
  x402Version: number;
  error: string;
  accepts: Array<{
    scheme: string;
    network: string;
    payTo: string;
    amount: string;
    asset: string;
    maxTimeoutSeconds: number;
    extra?: Record<string, unknown>;
  }>;
  note?: string;
}

/** Request the recommendation WITHOUT paying — expect HTTP 402. */
export async function fetchUnpaid(
  req: RecommendationRequest,
): Promise<{ status: number; body: PaymentRequired | Record<string, unknown> }> {
  const res = await fetch(`${API}/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  const body = (await res.json().catch(() => ({}))) as PaymentRequired | Record<string, unknown>;
  // x402 v2 serves the payment requirements in the PAYMENT-REQUIRED header
  // (base64 JSON); the body carries only {"error":"Payment required"}.
  // The header is CORS-exposed by the server, so the browser can read it.
  // Without this, `challenge.accepts` is undefined and the paywall panel
  // never renders even though the server answered a proper 402
  // (proven 4 Dec 2026: two e2e attempts sat on a blank panel).
  const header = res.headers.get('PAYMENT-REQUIRED') ?? res.headers.get('payment-required');
  if (header) {
    try {
      const padded = header.replace(/-/g, '+').replace(/_/g, '/');
      const decoded = JSON.parse(atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))) as PaymentRequired;
      return { status: res.status, body: { ...decoded, ...body } };
    } catch {
      // Fall through to the body-only result below.
    }
  }
  return { status: res.status, body };
}

interface PreparedTransfer {
  transaction: unknown;
  sender: string;
  recipient: string;
  amountMicroCcd: string;
  sponsor: string;
  expiresAt: string;
}

/**
 * Pay 1 CCD with the connected wallet and claim the recommendation.
 * onProgress reports each visible step for the UI.
 */
export async function payWithWallet(
  req: RecommendationRequest,
  accountAddress: string,
  provider: WalletApi,
  onProgress: (step: string) => void,
): Promise<RecommendationResult> {
  onProgress('Asking the server to prepare a sponsor-signed transfer (1 CCD)…');
  const prepareRes = await fetch(`${API}/checkout/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender: accountAddress }),
  });
  if (!prepareRes.ok) {
    const detail = (await prepareRes.json().catch(() => ({}))) as { detail?: string; error?: string };
    throw new Error(detail.detail ?? detail.error ?? 'Could not prepare the payment.');
  }
  const prepared = (await prepareRes.json()) as PreparedTransfer;

  onProgress('Please approve the 1 CCD transfer in your wallet — the network fee is sponsored, you pay no gas…');
  const signable = Transaction.signableFromJSON(prepared.transaction);
  const txHash = await provider.sendSponsoredTransaction(accountAddress, signable);

  onProgress('Payment submitted. Verifying it on chain…');
  // The claim needs the transaction FINALIZED, which takes a few seconds
  // after submit on testnet. The first claim fired immediately and failed
  // with tx_not_finalized (proven 4 Dec 2026: the 1 CCD payment went
  // through, the claim did not, and the page never retried). Retry the
  // claim a few times instead of failing on the first not-finalized.
  const maxClaimAttempts = 6;
  for (let attempt = 1; attempt <= maxClaimAttempts; attempt++) {
    const claimRes = await fetch(`${API}/checkout/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ txHash, sender: accountAddress, ...req }),
    });
    if (claimRes.ok) {
      return (await claimRes.json()) as RecommendationResult;
    }
    const detail = (await claimRes.json().catch(() => ({}))) as { error?: string; detail?: string };
    if (detail.error === 'tx_not_finalized' && attempt < maxClaimAttempts) {
      onProgress(`Payment submitted. Waiting for the transaction to finalize… (try ${attempt + 1} of ${maxClaimAttempts})`);
      await new Promise((resolve) => setTimeout(resolve, 4000));
      continue;
    }
    throw new Error(
      `Payment sent (tx ${txHash}) but the recommendation could not be claimed: ${detail.error ?? detail.detail ?? `HTTP ${claimRes.status}`}.`,
    );
  }
  throw new Error(`Payment sent (tx ${txHash}) but the recommendation could not be claimed: the transaction did not finalize in time.`);
}
