/**
 * x402 payments on Concordium testnet — exact scheme, 1 CCD, fee sponsored.
 *
 * Two buyer paths share one price and one sponsor:
 *
 * 1. Programmatic x402 (agents / scripts): POST /api/recommend is wrapped
 *    by @x402/express `paymentMiddleware`. No payment header -> 402 with
 *    the payment requirements; a valid `X-PAYMENT` header -> the in-process
 *    facilitator verifies, co-signs as sponsor (buyer pays no gas) and
 *    settles on chain, then the handler serves the recommendation.
 *
 * 2. Browser wallet checkout: the Concordium browser wallet cannot sign a
 *    raw transaction digest (its signMessage prepends bytes precisely so a
 *    message can never be a transaction), so the standard @x402/concordium
 *    client scheme — which needs an AccountSigner.sign(digest) — cannot be
 *    driven by the wallet. Instead the server prepares a sponsor-signed
 *    transfer (POST /api/checkout/prepare) and the wallet signs as sender
 *    and submits it via sendSponsoredTransaction; the server then verifies
 *    the submitted transaction on chain (POST /api/checkout/claim).
 *    Same 1 CCD, same sponsor, same on-chain settlement — different
 *    signing order, because the wallet API demands it.
 *
 * When the sponsor/merchant env is not configured, /api/recommend still
 * answers 402 (proving the paywall wiring) with an explicit note that
 * payment is not configured yet — it never pretends a payment succeeded.
 */
import {
  AccountAddress,
  CcdAmount,
  Transaction,
  TransactionExpiry,
  buildBasicAccountSigner,
} from '@concordium/web-sdk';
import {
  getConcordiumGrpcUrl,
  parseGrpcUrl,
  toConcordiumFacilitatorSigner,
} from '@x402/concordium';
import { ExactConcordiumScheme as FacilitatorScheme } from '@x402/concordium/exact/facilitator';
import { ExactConcordiumScheme as ServerScheme } from '@x402/concordium/exact/server';
import { x402Facilitator } from '@x402/core/facilitator';
import type { FacilitatorClient } from '@x402/core/server';
import type { PaymentPayload, PaymentRequirements, SupportedResponse } from '@x402/core/types';
import { paymentMiddleware, x402ResourceServer } from '@x402/express';
import type { NextFunction, Request, Response } from 'express';
import { nextNonce } from './chain.js';
import { assertFacilitatorConfigured, config, facilitatorConfigured } from './config.js';

export const X402_NETWORK = config.x402Network as `ccd:${string}`;
export const PRICE_MICRO_CCD = BigInt(config.x402PriceCcd) * 1_000_000n;

/** In-process facilitator client: wraps x402Facilitator, no HTTP hop. */
class LocalFacilitatorClient implements FacilitatorClient {
  constructor(private readonly facilitator: InstanceType<typeof x402Facilitator>) {}

  verify(payload: PaymentPayload, requirements: PaymentRequirements) {
    return this.facilitator.verify(payload, requirements);
  }

  settle(payload: PaymentPayload, requirements: PaymentRequirements) {
    return this.facilitator.settle(payload, requirements);
  }

  async getSupported(): Promise<SupportedResponse> {
    return this.facilitator.getSupported() as unknown as SupportedResponse;
  }
}

/** Build the in-process facilitator (needs sponsor env). */
export function createFacilitatorClient(): LocalFacilitatorClient {
  assertFacilitatorConfigured();
  const [host, port] = parseGrpcUrl(getConcordiumGrpcUrl(X402_NETWORK));
  const signer = toConcordiumFacilitatorSigner(
    config.facilitatorSponsorAddress,
    config.facilitatorPrivateKey,
    { host, port, useTls: true, network: X402_NETWORK },
  );
  const facilitator = new x402Facilitator().register(
    X402_NETWORK,
    new FacilitatorScheme({ signer }),
  );
  return new LocalFacilitatorClient(facilitator);
}

/**
 * Express middleware protecting POST /api/recommend with x402.
 * Configured mode: real @x402/express middleware + in-process facilitator.
 * Unconfigured mode: honest 402 that names the missing configuration.
 */
export function recommendPaymentMiddleware(): (req: Request, res: Response, next: NextFunction) => Promise<void> | void {
  if (!facilitatorConfigured()) {
    return (_req: Request, res: Response) => {
      res.status(402).json({
        x402Version: 2,
        error: 'payment_required',
        resource: {
          url: '/api/recommend',
          description: 'Premium sommelier recommendation (top 3 wines + order summary).',
          mimeType: 'application/json',
        },
        accepts: [
          {
            scheme: 'exact',
            network: X402_NETWORK,
            payTo: config.merchantAccountAddress || 'not-configured',
            amount: PRICE_MICRO_CCD.toString(),
            asset: 'CCD',
            maxTimeoutSeconds: 300,
            extra: {},
          },
        ],
        note: 'Payment is not configured on this server yet: set MERCHANT_ACCOUNT_ADDRESS, FACILITATOR_SPONSOR_ADDRESS and FACILITATOR_PRIVATE_KEY (testnet) to enable settlement. The 402 above proves the paywall wiring only.',
      });
    };
  }

  const facilitatorClient = createFacilitatorClient();
  const server = new x402ResourceServer(facilitatorClient).register(
    X402_NETWORK,
    new ServerScheme(),
  );
  return paymentMiddleware(
    {
      'POST /api/recommend': {
        accepts: {
          scheme: 'exact',
          network: X402_NETWORK,
          payTo: config.merchantAccountAddress,
          price: { amount: PRICE_MICRO_CCD.toString(), asset: 'CCD' },
          maxTimeoutSeconds: 300,
        },
        resource: '/api/recommend',
        description: 'Premium sommelier recommendation (top 3 wines + order summary).',
        mimeType: 'application/json',
      },
    },
    server,
    undefined,
    undefined,
    true, // sync with the facilitator on startup: initialize() must run so the
    // resource server learns the facilitator supports `exact` on this
    // network. With `false` the first request throws "Facilitator does not
    // support exact" and /api/recommend answers 500 instead of 402
    // (proven 4 Dec 2026). The facilitator is in-process, so this is a
    // cheap local getSupported() call, not a network round-trip.
  );
}

// --- Browser wallet checkout: sponsor-signed transfer preparation ---

export interface PreparedTransfer {
  /** Sponsor-signed transaction JSON for provider.sendSponsoredTransaction. */
  transaction: unknown;
  sender: string;
  recipient: string;
  amountMicroCcd: string;
  sponsor: string;
  expiresAt: string;
}

/**
 * Build a 1-CCD sponsored transfer from `sender` to the merchant and add
 * the facilitator's sponsor signature. The wallet then signs as sender and
 * submits it. The sponsor pays the network fee; the buyer pays only the
 * 1 CCD price.
 */
export async function prepareSponsoredTransfer(senderAddress: string): Promise<PreparedTransfer> {
  assertFacilitatorConfigured();
  const sender = AccountAddress.fromBase58(senderAddress);
  const recipient = AccountAddress.fromBase58(config.merchantAccountAddress);
  const sponsor = AccountAddress.fromBase58(config.facilitatorSponsorAddress);
  const nonce = await nextNonce(senderAddress);
  const expiry = TransactionExpiry.futureMinutes(10);

  const signable = Transaction.transfer({
    toAddress: recipient,
    amount: CcdAmount.fromCcd(config.x402PriceCcd),
  })
    .addMetadata({ sender, nonce, expiry })
    .addSponsor(sponsor)
    .build();

  const sponsorSigner = buildBasicAccountSigner(config.facilitatorPrivateKey);
  const sponsored = await Transaction.sponsor(signable, sponsorSigner);
  // NOTE: Transaction.toJSON() contains BigInts, which plain JSON.stringify
  // (what Express res.json uses) cannot serialize — it would 500. Go via
  // toJSONString (JSONBig: bigints become plain numbers) and parse back so
  // the response is plain JSON the browser can feed to signableFromJSON.
  return {
    transaction: JSON.parse(Transaction.toJSONString(sponsored)),
    sender: senderAddress,
    recipient: config.merchantAccountAddress,
    amountMicroCcd: PRICE_MICRO_CCD.toString(),
    sponsor: config.facilitatorSponsorAddress,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  };
}
