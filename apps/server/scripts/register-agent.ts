/**
 * Register the Verified Sommelier agent in the CIS-8004 Agent Registry
 * (testnet) via the hosted MCP server.
 *
 * Steps:
 *   1. build_agent_card -> Agent Card JSON (+ metadata hash).
 *   2. Write the card BYTE-EXACT to apps/web/public/.well-known/agent-card.json
 *      (the web app serves it; deploy first, then continue).
 *   3. build_register -> sign-ready payload; print it for signing in the
 *      Concordium Wallet for Web (this script NEVER signs — no private key
 *      is ever read here).
 *   4. After the wallet submits the registration, verify_agent_card
 *      (pass --token-id <id>) -> expect match: true.
 *
 * Usage:
 *   npm run register-agent --workspace=verified-sommelier-server
 *   # deploy the web app so the card URL serves the exact bytes, then:
 *   npm run register-agent --workspace=verified-sommelier-server -- --token-id <id>
 *
 * Env needed: OWNER_ACCOUNT_ADDRESS, AGENT_CARD_URL.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../src/config.js';
import { buildAgentCard, buildRegister, verifyAgentCard } from '../src/registry.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CARD_PATH = resolve(__dirname, '../../web/public/.well-known/agent-card.json');

function flagValue(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

async function main(): Promise<void> {
  if (!config.ownerAccountAddress) {
    throw new Error('Set OWNER_ACCOUNT_ADDRESS (testnet account that will own the agent).');
  }
  if (!config.agentCardUrl) {
    throw new Error('Set AGENT_CARD_URL (public URL where the card will be hosted).');
  }

  const tokenIdArg = flagValue('--token-id') ?? config.agentTokenId;

  // Step 4 only: verify an already-registered agent.
  if (tokenIdArg) {
    console.log(`Verifying agent card for token_id ${tokenIdArg} ...`);
    const result = await verifyAgentCard({ token_id: tokenIdArg });
    console.log(JSON.stringify(result, null, 2));
    console.log(`\nExplorer: ${config.explorerBase}/`);
    return;
  }

  // Step 1: build the Agent Card.
  console.log('Building Agent Card via MCP build_agent_card ...');
  const card = await buildAgentCard({
    name: 'Verified Sommelier',
    description:
      'A verified AI sommelier: proves the buyer is 18+ with a zero-knowledge Concordium ID proof (no personal data stored), shows its Verified by Concordium badge, and sells premium wine recommendations for 1 CCD over x402 — network fee sponsored, so the buyer never needs CCD for gas.',
    agent_uri: config.agentCardUrl,
    owner_account: config.ownerAccountAddress,
    skills: [
      {
        id: 'wine-recommendation',
        name: 'Wine recommendation',
        description: 'Recommends wines from a curated cellar for a dish and occasion, with a pick-up reservation.',
        tags: ['wine', 'pairing', 'sommelier'],
      },
      {
        id: 'age-gated-sale',
        name: 'Age-gated sale',
        description: 'Only serves buyers who prove age 18+ via Concordium ID; no personal data is stored.',
        tags: ['age-verification', 'privacy', 'verify-and-access'],
      },
      {
        id: 'x402-payment',
        name: 'x402 payment',
        description: 'Sells a recommendation for 1 CCD over the x402 exact scheme on Concordium testnet.',
        tags: ['x402', 'payments', 'ccd'],
      },
    ],
    provider: { organization: 'ardi ketong', url: 'https://github.com/ketong112/sommelier-terverifikasi' },
    documentation_url: 'https://github.com/ketong112/sommelier-terverifikasi',
  });

  // Step 2: write the card byte-exact (no reformatting, no pretty-print).
  mkdirSync(dirname(CARD_PATH), { recursive: true });
  writeFileSync(CARD_PATH, card.agent_card_json);
  const ours = createHash('sha256').update(card.agent_card_json).digest('hex');
  console.log(`\nCard written to ${CARD_PATH}`);
  console.log(`sha256 (ours):  ${ours}`);
  console.log(`sha256 (theirs): ${card.metadata_hash_hex}`);
  if (ours !== card.metadata_hash_hex) {
    throw new Error('SHA-256 mismatch between the written card and metadata_hash_hex — DO NOT register yet.');
  }
  console.log('Hash matches. Now DEPLOY the web app so the card URL serves these exact bytes.');
  if (card.token_address) console.log(`Token address (badge, once minted): ${card.token_address}`);

  // Step 3: build the register payload for wallet signing.
  console.log('\nBuilding register payload via MCP build_register ...');
  const register = await buildRegister({
    agent_uri: config.agentCardUrl,
    metadata_hash_hex: card.metadata_hash_hex,
    sender: config.ownerAccountAddress,
  });
  console.log('\n--- SIGN THIS IN THE CONCORDIUM WALLET FOR WEB (testnet) ---');
  console.log(JSON.stringify(register, null, 2));
  console.log('--------------------------------------------------------------');
  console.log('After the wallet submits the transaction, re-run with:');
  console.log('  npm run register-agent -- --token-id <token_id from the receipt>');
  console.log('Then fill AGENT_TOKEN_ID and AGENT_BADGE in .env and redeploy.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
