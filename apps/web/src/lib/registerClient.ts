/**
 * Owner-only agent registration client.
 *
 * Flow (same wallet pattern as the checkout): the server prepares a
 * sponsor-signed CIS-8004 `register` transaction — the browser never sees
 * any private key — and the wallet signs as sender and submits it.
 *
 * The values below are PINNED: they are the verbatim MCP `build_register`
 * output for the live Agent Card. The UI shows them before submitting,
 * and after `/api/register/prepare` answers it refuses to proceed unless
 * the server echoed exactly these values back. If anything differs, the
 * registration must not go ahead — the on-chain hash has to match the
 * served card bytes exactly.
 */
import { Transaction } from '@concordium/web-sdk';
import type { WalletApi } from './concordium.js';

const API = '/api';

/** The only account allowed to register this agent (the owner, testnet). */
export const OWNER_ACCOUNT_ADDRESS = '3pRsu5bcC3KYp4o1dagXDUH6NJAASj1HtXFioobUeKME66Zg8j';
/** CIS-8004 Agent Registry on Concordium testnet. */
export const REGISTER_CONTRACT_INDEX = 12802;
export const REGISTER_CONTRACT_SUBINDEX = 0;
export const REGISTER_RECEIVE_NAME = 'CIS-8004.register';
export const REGISTER_MAX_ENERGY = 30000;
export const REGISTER_CARD_URL =
  'https://ketong112.github.io/sommelier-terverifikasi/.well-known/agent-card.json';
export const REGISTER_METADATA_HASH_HEX =
  '5e5777f7f7fbe6d862234bffa0d08b06228c145e5a859c4ec8df3f0963bc981c';
/** Serialized `register` parameter, verbatim from MCP `build_register`. */
export const REGISTER_PARAMETER_HEX =
  '014f00000068747470733a2f2f6b65746f6e673131322e6769746875622e696f2f736f6d6d656c6965722d7465727665726966696b6173692f2e77656c6c2d6b6e6f776e2f6167656e742d636172642e6a736f6e015e5777f7f7fbe6d862234bffa0d08b06228c145e5a859c4ec8df3f0963bc981c0000000000';

export const TESTNET_EXPLORER_BASE = 'https://ccdexplorer.io/testnet';

export interface PreparedRegister {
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

/** Ask the server for the sponsor-signed register transaction. */
export async function prepareRegister(sender: string): Promise<PreparedRegister> {
  const res = await fetch(`${API}/register/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender }),
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
    if (res.status === 503) {
      throw new Error(
        'Registration server is not ready yet: the facilitator sponsor is not configured. ' +
          (detail.detail ?? ''),
      );
    }
    if (res.status === 403) {
      throw new Error('This account is not the agent owner. Only the owner can register.');
    }
    throw new Error(detail.detail ?? detail.error ?? `Registration prepare failed (HTTP ${res.status}).`);
  }
  return (await res.json()) as PreparedRegister;
}

/**
 * Refuse to submit unless the prepared transaction echoes the pinned
 * values exactly — a mismatch means the card, the hash, or the contract
 * changed, and registering would anchor the wrong metadata.
 */
export function verifyPrepared(prepared: PreparedRegister): void {
  const mismatches: string[] = [];
  if (prepared.sender !== OWNER_ACCOUNT_ADDRESS) mismatches.push('sender');
  if (
    prepared.contract.index !== REGISTER_CONTRACT_INDEX ||
    prepared.contract.subindex !== REGISTER_CONTRACT_SUBINDEX
  ) {
    mismatches.push('contract');
  }
  if (prepared.receiveName !== REGISTER_RECEIVE_NAME) mismatches.push('receive function');
  if (prepared.maxEnergy !== REGISTER_MAX_ENERGY) mismatches.push('max energy');
  if (prepared.parameterHex !== REGISTER_PARAMETER_HEX) mismatches.push('parameter');
  if (prepared.cardUrl !== REGISTER_CARD_URL) mismatches.push('card URL');
  if (prepared.metadataHashHex !== REGISTER_METADATA_HASH_HEX) mismatches.push('metadata hash');
  if (mismatches.length > 0) {
    throw new Error(
      `Prepared registration does not match the pinned values (${mismatches.join(', ')}). Aborted — do not sign.`,
    );
  }
}

/**
 * Submit the prepared transaction through the wallet. The wallet signs as
 * sender (its own key, never visible to this app) and returns the tx hash.
 */
export async function submitRegister(
  provider: WalletApi,
  accountAddress: string,
  prepared: PreparedRegister,
): Promise<string> {
  const signable = Transaction.signableFromJSON(prepared.transaction);
  return provider.sendSponsoredTransaction(accountAddress, signable);
}

export function explorerTxUrl(txHash: string): string {
  return `${TESTNET_EXPLORER_BASE}/transaction/${txHash}`;
}
