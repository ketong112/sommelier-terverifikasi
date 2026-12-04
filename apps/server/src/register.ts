/**
 * Owner-only agent registration: prepare a SPONSORED CIS-8004 `register`
 * transaction for the browser wallet.
 *
 * Why sponsored (and why the server prepares it):
 * - The wallet's plain `sendTransaction` cannot carry this payload: for an
 *   Update it only serializes JSON parameters through a schema, and there
 *   is no raw-bytes path. Rebuilding the parameter from JSON would be a
 *   re-derivation of the MCP output — forbidden for this transaction.
 * - The wallet's `sendSponsoredTransaction` takes a fully-built signable
 *   transaction, but its confirmation screen reads `header.sponsor`
 *   directly, so the transaction MUST carry a sponsor.
 * - The sponsor signature can only come from whoever holds the sponsor
 *   key — the server (FACILITATOR_PRIVATE_KEY, testnet faucet CCD only).
 *   The browser never sees any private key: it only forwards the
 *   server-signed transaction to the wallet, which signs as sender and
 *   submits it. Same pattern as the checkout flow (x402.ts).
 *
 * The values below are FIXED — they are the verbatim output of MCP
 * `build_register` for the live Agent Card. Do NOT re-derive them, do NOT
 * edit them: the on-chain metadata hash must match the card bytes served
 * at AGENT_CARD_URL exactly, or registration is worthless.
 */
import {
  AccountAddress,
  buildBasicAccountSigner,
  CcdAmount,
  ContractAddress,
  Energy,
  Parameter,
  Payload,
  ReceiveName,
  Transaction,
  TransactionExpiry,
} from '@concordium/web-sdk';
import { nextNonce } from './chain.js';
import { assertFacilitatorConfigured, config } from './config.js';

/** CIS-8004 Agent Registry on Concordium testnet (from MCP build_register). */
export const REGISTER_CONTRACT_INDEX = 12802;
export const REGISTER_CONTRACT_SUBINDEX = 0;
/** Receive function on the registry contract. */
export const REGISTER_RECEIVE_NAME = 'CIS-8004.register';
/** Max contract execution energy (from MCP build_register). */
export const REGISTER_MAX_ENERGY = 30000;
/** The live Agent Card URL whose bytes the metadata hash commits to. */
export const REGISTER_CARD_URL =
  'https://ketong112.github.io/sommelier-terverifikasi/.well-known/agent-card.json';
/** SHA-256 of the live Agent Card bytes (must match the served file). */
export const REGISTER_METADATA_HASH_HEX =
  '5e5777f7f7fbe6d862234bffa0d08b06228c145e5a859c4ec8df3f0963bc981c';
/**
 * Serialized `register` parameter, verbatim from MCP `build_register`.
 * Layout (CIS-8004 RegisterParams): OptionalString agent_uri (79-byte URL),
 * OptionalHash256 metadata_hash, OptionalExtRef absent, metadata count 0.
 * Used as opaque bytes — never decoded or rebuilt here.
 */
export const REGISTER_PARAMETER_HEX =
  '014f00000068747470733a2f2f6b65746f6e673131322e6769746875622e696f2f736f6d6d656c6965722d7465727665726966696b6173692f2e77656c6c2d6b6e6f776e2f6167656e742d636172642e6a736f6e015e5777f7f7fbe6d862234bffa0d08b06228c145e5a859c4ec8df3f0963bc981c0000000000';

export interface PreparedRegister {
  /** Sponsor-signed transaction JSON for provider.sendSponsoredTransaction. */
  transaction: unknown;
  sender: string;
  contract: { index: number; subindex: number };
  receiveName: string;
  maxEnergy: number;
  parameterHex: string;
  cardUrl: string;
  metadataHashHex: string;
  sponsor: string;
  expiresAt: string;
}

/**
 * Build a sponsor-signed CIS-8004 `register` transaction for `sender`.
 * Only the agent owner may register (the sender must be the owner account
 * in the server env). The facilitator sponsor pays the network fee.
 */
export async function prepareSponsoredRegister(senderAddress: string): Promise<PreparedRegister> {
  assertFacilitatorConfigured();
  if (!config.ownerAccountAddress || senderAddress !== config.ownerAccountAddress) {
    throw new Error('Sender must be the agent owner account (OWNER_ACCOUNT_ADDRESS).');
  }
  const sender = AccountAddress.fromBase58(senderAddress);
  const sponsor = AccountAddress.fromBase58(config.facilitatorSponsorAddress);
  const nonce = await nextNonce(senderAddress);
  const expiry = TransactionExpiry.futureMinutes(10);

  const signable = Transaction.updateContract(
    Payload.updateContract({
      amount: CcdAmount.fromMicroCcd(0),
      address: ContractAddress.create(REGISTER_CONTRACT_INDEX, REGISTER_CONTRACT_SUBINDEX),
      receiveName: ReceiveName.fromString(REGISTER_RECEIVE_NAME),
      message: Parameter.fromHexString(REGISTER_PARAMETER_HEX),
    }),
    Energy.create(REGISTER_MAX_ENERGY),
  )
    .addMetadata({ sender, nonce, expiry })
    .addSponsor(sponsor)
    .build();

  const sponsorSigner = buildBasicAccountSigner(config.facilitatorPrivateKey);
  const sponsored = await Transaction.sponsor(signable, sponsorSigner);
  // NOTE: Transaction.toJSON() contains BigInts, which plain JSON.stringify
  // (what Express res.json uses) cannot serialize — it would 500. Go via
  // toJSONString (JSONBig: bigints become plain numbers) and parse back so
  // the response is plain JSON the browser can feed to signableFromJSON.
  // (Same latent bug fixed in x402.ts prepareSponsoredTransfer.)
  return {
    transaction: JSON.parse(Transaction.toJSONString(sponsored)),
    sender: senderAddress,
    contract: { index: REGISTER_CONTRACT_INDEX, subindex: REGISTER_CONTRACT_SUBINDEX },
    receiveName: REGISTER_RECEIVE_NAME,
    maxEnergy: REGISTER_MAX_ENERGY,
    parameterHex: REGISTER_PARAMETER_HEX,
    cardUrl: REGISTER_CARD_URL,
    metadataHashHex: REGISTER_METADATA_HASH_HEX,
    sponsor: config.facilitatorSponsorAddress,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  };
}
