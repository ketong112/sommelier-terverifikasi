/**
 * Owner-only agent-card update client — NO SERVER.
 *
 * The agent was registered on-chain BEFORE its Agent Card carried the badge
 * token address, so the registry's badge check fails ("badge is missing
 * required field tokenAddress"). The card served at the agent URI has since
 * been refreshed to include it — this client points the on-chain record at
 * the refreshed card by submitting a CIS-8004 `setAgentURI` update for the
 * registered token. The wallet signs and submits directly and the owner pays
 * the small network fee himself (testnet CCD from the faucet; max 30,000
 * energy, i.e. at most 0.03 CCD, usually much less). The browser never sees
 * any private key.
 *
 * How the parameters are serialized: the wallet's `sendTransaction` takes
 * schema-typed JSON parameters plus the module schema (base64). The schema
 * is the official CIS-8004 module schema published by the Concordium Agent
 * Registry DApp (see agentRegistrySchema.ts). Before submitting, this file
 * re-serializes the parameters locally with @concordium/web-sdk and refuses
 * unless the bytes equal the pinned MCP `build_set_agent_uri` output exactly
 * — so the on-chain metadata hash can only ever match the served card bytes.
 *
 * Parameter provenance (MCP `build_set_agent_uri`, network testnet, token
 * 1727, sender = owner, 2026-12-04): receive_name `CIS-8004.setAgentURI`,
 * suggested_energy 30000. The SDK wants the BARE entrypoint name
 * `setAgentURI` (not `CIS-8004.setAgentURI`, not `set_agent_uri`); the
 * `token_id` is the CIS-2 TokenIdU64 encoding of 1727 (`bf06000000000000`).
 * Verified: `serializeUpdateContractParameters` with these parameters
 * reproduces the pinned parameter hex byte-for-byte.
 */
import {
  AccountTransactionType,
  CcdAmount,
  ContractAddress,
  ContractName,
  Energy,
  EntrypointName,
  ReceiveName,
  serializeUpdateContractParameters,
} from '@concordium/web-sdk';
import { SchemaType } from '@concordium/browser-wallet-api-helpers';
import type { SmartContractParameters, WalletApi } from '@concordium/browser-wallet-api-helpers';
import { AGENT_REGISTRY_SCHEMA_BASE64 } from './agentRegistrySchema.js';
import {
  OWNER_ACCOUNT_ADDRESS,
  REGISTER_CARD_URL,
  REGISTER_CONTRACT_INDEX,
  REGISTER_CONTRACT_SUBINDEX,
  explorerTxUrl,
} from './registerClient.js';

export { OWNER_ACCOUNT_ADDRESS, explorerTxUrl };

/** The registered agent's CIS-2 token id (on-chain, testnet). */
export const UPDATE_TOKEN_ID = 1727;
/** The registered agent's CIS-2 token address (badge). */
export const UPDATE_TOKEN_ADDRESS = 'JyP9XVUfFLkBW2gvawy7p';
/** CIS-8004 Agent Registry on Concordium testnet (same contract as register). */
export const UPDATE_CONTRACT_INDEX = REGISTER_CONTRACT_INDEX;
export const UPDATE_CONTRACT_SUBINDEX = REGISTER_CONTRACT_SUBINDEX;
export const UPDATE_RECEIVE_NAME = 'CIS-8004.setAgentURI';
export const UPDATE_MAX_ENERGY = 30000;
export const UPDATE_CARD_URL = REGISTER_CARD_URL;
export const UPDATE_METADATA_HASH_HEX =
  '6335a833863cb83955efbd476698c4f8a0b6a2af02d705c23e5bc63e5bb18bdd';
/** Serialized `setAgentURI` parameter, verbatim from MCP `build_set_agent_uri`. */
export const UPDATE_PARAMETER_HEX =
  '08bf06000000000000014f00000068747470733a2f2f6b65746f6e673131322e6769746875622e696f2f736f6d6d656c6965722d7465727665726966696b6173692f2e77656c6c2d6b6e6f776e2f6167656e742d636172642e6a736f6e016335a833863cb83955efbd476698c4f8a0b6a2af02d705c23e5bc63e5bb18bdd';

/**
 * The `setAgentURI` parameters as schema-typed JSON, verbatim from MCP
 * `build_set_agent_uri` `parameter_json`. Never edit — the metadata hash pins
 * the served Agent Card bytes.
 */
export const UPDATE_PARAMETERS: SmartContractParameters = {
  token_id: 'bf06000000000000',
  agent_uri: {
    Some: ['https://ketong112.github.io/sommelier-terverifikasi/.well-known/agent-card.json'],
  },
  metadata_hash: {
    Some: [
      [
        99, 53, 168, 51, 134, 60, 184, 57, 85, 239, 189, 71, 102, 152, 196, 248, 160, 182, 162,
        175, 2, 215, 5, 194, 62, 91, 198, 62, 91, 177, 139, 221,
      ],
    ],
  },
};

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Prove the parameters + schema serialize to exactly the pinned MCP bytes.
 * Throws (and the wallet is never asked to sign) on any mismatch.
 */
export function verifyUpdateCardSerialization(): void {
  const serialized = serializeUpdateContractParameters(
    ContractName.fromString('CIS-8004'),
    EntrypointName.fromString('setAgentURI'),
    UPDATE_PARAMETERS,
    base64ToArrayBuffer(AGENT_REGISTRY_SCHEMA_BASE64),
  );
  if (bytesToHex(serialized.buffer) !== UPDATE_PARAMETER_HEX) {
    throw new Error(
      'Update-card parameters do not serialize to the pinned bytes. Aborted — do not sign.',
    );
  }
}

/**
 * Submit the CIS-8004 `setAgentURI` transaction from the owner's wallet.
 * The owner is the sender and pays the small network fee himself.
 * Returns the transaction hash.
 */
export async function submitUpdateCard(
  provider: WalletApi,
  accountAddress: string,
): Promise<string> {
  verifyUpdateCardSerialization();
  return provider.sendTransaction(
    accountAddress,
    AccountTransactionType.Update,
    {
      amount: CcdAmount.fromMicroCcd(0n),
      address: ContractAddress.create(UPDATE_CONTRACT_INDEX, UPDATE_CONTRACT_SUBINDEX),
      receiveName: ReceiveName.fromJSON(UPDATE_RECEIVE_NAME),
      maxContractExecutionEnergy: Energy.create(UPDATE_MAX_ENERGY),
    },
    UPDATE_PARAMETERS,
    { type: SchemaType.Module, value: AGENT_REGISTRY_SCHEMA_BASE64 },
  );
}
