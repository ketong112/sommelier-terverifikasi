/**
 * Programmatic x402 buyer demo (Node, not the browser).
 *
 * Pays 1 CCD for a recommendation using the standard x402 flow:
 *   request -> 402 -> wrapFetchWithPayment signs a sponsored transfer
 *   with the payer's key -> facilitator co-signs + settles -> 200.
 *
 * This is the path an AI agent buyer takes. It needs a funded testnet
 * payer account (faucet CCD) — env CCD_PAYER_ADDRESS + CCD_PAYER_PRIVATE_KEY.
 * Those keys are NEVER committed; this script only reads them from env.
 *
 * Usage (server running on PORT, default 3001):
 *   CCD_PAYER_ADDRESS=<addr> CCD_PAYER_PRIVATE_KEY=<hex> \
 *   SERVER_URL=http://localhost:3001 npm run ... (tsx scripts/pay-demo.ts)
 */
import { AccountAddress, buildBasicAccountSigner } from '@concordium/web-sdk';
import { ExactConcordiumScheme } from '@x402/concordium/exact/client';
import { wrapFetchWithPayment, x402Client } from '@x402/fetch';

const SERVER_URL = process.env.SERVER_URL ?? 'http://localhost:3001';
const NETWORK = 'ccd:4221332d34e1694168c2a0c0b3fd0f27' as const;

async function main(): Promise<void> {
  const address = process.env.CCD_PAYER_ADDRESS;
  const key = process.env.CCD_PAYER_PRIVATE_KEY;
  if (!address || !key) {
    throw new Error('Set CCD_PAYER_ADDRESS and CCD_PAYER_PRIVATE_KEY (testnet payer, faucet CCD).');
  }
  const signer = {
    accountAddress: AccountAddress.fromBase58(address),
    signer: buildBasicAccountSigner(key),
  };
  const client = new x402Client().register(NETWORK, new ExactConcordiumScheme(signer));
  const fetchWithPay = wrapFetchWithPayment(fetch, client);

  console.log('1) Requesting a recommendation WITHOUT payment (expect 402) ...');
  const unpaid = await fetch(`${SERVER_URL}/api/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dish: 'grilled salmon', occasion: 'date' }),
  });
  console.log(`   -> HTTP ${unpaid.status}`);
  console.log(`   -> ${JSON.stringify(await unpaid.json()).slice(0, 300)}`);

  console.log('2) Requesting WITH x402 payment (1 CCD, fee sponsored) ...');
  const paid = await fetchWithPay(`${SERVER_URL}/api/recommend`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dish: 'grilled salmon', occasion: 'date' }),
  });
  console.log(`   -> HTTP ${paid.status}`);
  const body = await paid.json();
  console.log(JSON.stringify(body, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
