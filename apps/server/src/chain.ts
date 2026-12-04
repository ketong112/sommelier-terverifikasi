/**
 * Read-only chain access on Concordium testnet.
 * Uses the gRPC-web client from @concordium/web-sdk (no node binary needed).
 */
import {
  AccountAddress,
  ConcordiumGRPCWebClient,
  TransactionHash,
  TransactionKindString,
  TransactionStatusEnum,
  TransactionSummaryType,
  isTransferLikeSummary,
} from '@concordium/web-sdk';
import { config } from './config.js';

let client: ConcordiumGRPCWebClient | null = null;

export function grpcClient(): ConcordiumGRPCWebClient {
  client ??= new ConcordiumGRPCWebClient(config.grpcHost, config.grpcPort, { timeout: 15000 });
  return client;
}

export interface TxCheck {
  status: 'finalized' | 'committed' | 'received' | 'absent';
  /** Sender account address (base58check), when the tx is known. */
  sender?: string;
  /** Recipient of a simple transfer, when applicable. */
  recipient?: string;
  /** Amount in microCCD, when applicable. */
  amountMicroCcd?: string;
  /** Human-readable failure reason, when the tx failed on chain. */
  rejectReason?: string;
}

/**
 * Look up a transaction by hash and summarise what matters for payment
 * verification. Returns status 'absent' when the node has never seen it
 * (the node answers getBlockItemStatus with an error in that case).
 */
export async function checkTransaction(txHashHex: string): Promise<TxCheck> {
  let status;
  try {
    status = await grpcClient().getBlockItemStatus(TransactionHash.fromHexString(txHashHex));
  } catch (err) {
    console.error('[chain] getBlockItemStatus failed:', err);
    return { status: 'absent' };
  }
  if (status.status === TransactionStatusEnum.Received) return { status: 'received' };
  if (status.status === TransactionStatusEnum.Committed) {
    return { status: 'committed' };
  }
  // Finalized: a single outcome.
  const summary = status.outcome.summary;
  if (!summary) return { status: 'finalized' };
  if (summary.type !== TransactionSummaryType.AccountTransaction) return { status: 'finalized' };
  const sender = summary.sender.address;
  if (summary.transactionType === TransactionKindString.Failed) {
    const rejectReason = summary.rejectReason ? JSON.stringify(summary.rejectReason) : 'unknown';
    return { status: 'finalized', sender, rejectReason };
  }
  if (isTransferLikeSummary(summary)) {
    return {
      status: 'finalized',
      sender,
      recipient: summary.transfer.to.address,
      amountMicroCcd: summary.transfer.amount.microCcdAmount.toString(),
    };
  }
  return { status: 'finalized', sender };
}

/** True when the account exists on testnet (has at least one credential). */
export async function accountExists(address: string): Promise<boolean> {
  try {
    const info = await grpcClient().getAccountInfo(AccountAddress.fromBase58(address));
    return Object.keys(info.accountCredentials).length > 0;
  } catch (err) {
    // Log: a node/transport failure must never silently masquerade as an
    // "unknown account" — that is what broke every age proof before the
    // gRPC host scheme was fixed (see config.grpcHost).
    console.error('[chain] getAccountInfo failed:', err);
    return false;
  }
}

/** Next nonce (sequence number) for an account — needed to build a transfer. */
export async function nextNonce(address: string) {
  const { nonce } = await grpcClient().getNextAccountNonce(AccountAddress.fromBase58(address));
  return nonce;
}
