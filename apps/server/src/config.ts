/**
 * Runtime configuration, read once from the environment.
 * Secrets are never logged and never committed — see .env.example.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

function optional(name: string, fallback = ''): string {
  return process.env[name] ?? fallback;
}

/**
 * The gRPC-web client builds its transport as `${host}:${port}`, so the
 * host MUST carry a scheme — a bare `grpc.testnet.concordium.com` makes
 * every fetch fail instantly and every account look "unknown". Default to
 * the https endpoint and normalize a scheme-less env value defensively.
 */
function grpcHost(): string {
  const value = optional('CONCORDIUM_GRPC_HOST', 'https://grpc.testnet.concordium.com');
  return value.includes('://') ? value : `https://${value}`;
}

export const config = {
  port: Number(process.env.PORT ?? 3001),
  webOrigin: optional('WEB_ORIGIN', 'http://localhost:5173'),

  network: 'testnet' as const,
  grpcHost: grpcHost(),
  grpcPort: Number(process.env.CONCORDIUM_GRPC_PORT ?? 20000),
  explorerBase: optional('CCD_EXPLORER_BASE', 'https://ccdexplorer.io/testnet'),

  mcpEndpoint: optional('MCP_ENDPOINT', 'https://agent-registry-mcp.concordium.com/mcp'),
  mcpRestBase: optional('MCP_REST_BASE', 'https://agent-registry-mcp.concordium.com/v1'),
  registryContractIndex: Number(process.env.REGISTRY_CONTRACT_INDEX ?? 12802),
  registryContractSubindex: Number(process.env.REGISTRY_CONTRACT_SUBINDEX ?? 0),

  ownerAccountAddress: optional('OWNER_ACCOUNT_ADDRESS'),
  agentCardUrl: optional('AGENT_CARD_URL'),
  agentTokenId: optional('AGENT_TOKEN_ID'),
  agentBadge: optional('AGENT_BADGE'),

  x402Network: optional('X402_NETWORK', 'ccd:4221332d34e1694168c2a0c0b3fd0f27'),
  x402PriceCcd: Number(process.env.X402_PRICE_CCD ?? 1),
  merchantAccountAddress: optional('MERCHANT_ACCOUNT_ADDRESS'),
  facilitatorSponsorAddress: optional('FACILITATOR_SPONSOR_ADDRESS'),
  facilitatorPrivateKey: optional('FACILITATOR_PRIVATE_KEY'),

  ageMin: Number(process.env.AGE_STATEMENT_MIN ?? 18),
} as const;

/** True when the in-process x402 facilitator can actually sponsor payments. */
export function facilitatorConfigured(): boolean {
  return Boolean(config.facilitatorSponsorAddress && config.facilitatorPrivateKey && config.merchantAccountAddress);
}

export function assertFacilitatorConfigured(): void {
  if (!config.facilitatorSponsorAddress || !config.facilitatorPrivateKey) {
    throw new Error(
      'Facilitator not configured: set FACILITATOR_SPONSOR_ADDRESS and FACILITATOR_PRIVATE_KEY (testnet sponsor account, faucet CCD only).',
    );
  }
  if (!config.merchantAccountAddress) {
    throw new Error('Facilitator not configured: set MERCHANT_ACCOUNT_ADDRESS (testnet merchant account).');
  }
}

export { required };
