/**
 * Owner-only agent registration client — NO SERVER.
 *
 * The wallet submits a plain CIS-8004 `register` update transaction and the
 * owner pays the small network fee himself (testnet CCD from the faucet;
 * max 30,000 energy, i.e. at most 0.03 CCD, usually much less). The browser
 * never sees any private key.
 *
 * How the parameters are serialized: the wallet's `sendTransaction` takes
 * schema-typed JSON parameters plus the module schema (base64). The schema
 * is the official CIS-8004 module schema published by the Concordium Agent
 * Registry DApp (see agentRegistrySchema.ts). Before submitting, this file
 * re-serializes the parameters locally with @concordium/web-sdk and refuses
 * unless the bytes equal the pinned MCP `build_register` output exactly —
 * so the on-chain metadata hash can only ever match the served card bytes.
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

/**
 * The `register` parameters as schema-typed JSON, verbatim from MCP
 * `build_register` `parameter_json`. Never edit — the metadata hash pins the
 * served Agent Card bytes.
 */
export const REGISTER_PARAMETERS: SmartContractParameters = {
  agent_uri: {
    Some: ['https://ketong112.github.io/sommelier-terverifikasi/.well-known/agent-card.json'],
  },
  metadata_hash: {
    Some: [
      [
        94, 87, 119, 247, 247, 251, 230, 216, 98, 35, 75, 255, 160, 208, 139, 6, 34, 140, 20, 94,
        90, 133, 156, 78, 200, 223, 63, 9, 99, 188, 152, 28,
      ],
    ],
  },
  external_reference: { None: [] },
  initial_metadata: [],
};

/** CCDExplorer testnet link for a transaction hash. */
export function explorerTxUrl(txHash: string): string {
  return `https://ccdexplorer.io/testnet/transaction/${txHash}`;
}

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
export function verifyRegisterSerialization(): void {
  const serialized = serializeUpdateContractParameters(
    ContractName.fromString('CIS-8004'),
    EntrypointName.fromString('register'),
    REGISTER_PARAMETERS,
    base64ToArrayBuffer(AGENT_REGISTRY_SCHEMA_BASE64),
  );
  if (bytesToHex(serialized.buffer) !== REGISTER_PARAMETER_HEX) {
    throw new Error(
      'Register parameters do not serialize to the pinned bytes. Aborted — do not sign.',
    );
  }
}

/**
 * Submit the CIS-8004 `register` transaction from the owner's wallet.
 * The owner is the sender and pays the small network fee himself.
 * Returns the transaction hash.
 */
export async function submitRegister(
  provider: WalletApi,
  accountAddress: string,
): Promise<string> {
  verifyRegisterSerialization();
  return provider.sendTransaction(
    accountAddress,
    AccountTransactionType.Update,
    {
      amount: CcdAmount.fromMicroCcd(0n),
      address: ContractAddress.create(REGISTER_CONTRACT_INDEX, REGISTER_CONTRACT_SUBINDEX),
      receiveName: ReceiveName.fromJSON(REGISTER_RECEIVE_NAME),
      maxContractExecutionEnergy: Energy.create(REGISTER_MAX_ENERGY),
    },
    REGISTER_PARAMETERS,
    { type: SchemaType.Module, value: AGENT_REGISTRY_SCHEMA_BASE64 },
  );
}
