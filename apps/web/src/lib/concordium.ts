/**
 * Concordium browser wallet access.
 * The wallet is the only place the user's keys live — this app never sees
 * a seed phrase or a private key.
 */
import { detectConcordiumProvider } from '@concordium/browser-wallet-api-helpers';
import type { WalletApi } from '@concordium/browser-wallet-api-helpers';

export type { WalletApi };

/** Detect the Concordium Wallet for Web (throws a friendly error when absent). */
export async function getProvider(): Promise<WalletApi> {
  try {
    return await detectConcordiumProvider(5000);
  } catch {
    throw new Error(
      'Concordium Wallet not found. Install Concordium Wallet for Web, switch it to Testnet, and reload this page.',
    );
  }
}

/** Ask the wallet to connect and return the selected account address. */
export async function connectAccount(provider: WalletApi): Promise<string> {
  const accounts = await provider.requestAccounts();
  if (!accounts || accounts.length === 0) {
    throw new Error('No account was connected. Select an account in the wallet and try again.');
  }
  return accounts[0];
}
