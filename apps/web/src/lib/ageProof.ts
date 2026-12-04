/**
 * Age proof via Concordium ID (Verify and Access).
 *
 * Pattern from Concordium's simpleAgeVerification example:
 * the server issues a fresh challenge, the wallet builds a zero-knowledge
 * proof that the holder is 18+ (bound to that challenge), and the server
 * verifies it — returning only a boolean. No date of birth, name or any
 * other personal attribute ever leaves the wallet.
 */
import type { CredentialStatements, VerifiablePresentation } from '@concordium/web-sdk';
import { API } from './apiBase.js';
import { connectAccount, getProvider } from './concordium.js';

export interface AgeProofOutcome {
  verified: boolean;
  accountAddress: string;
  reason?: string;
}

async function getChallenge(): Promise<string> {
  const res = await fetch(`${API}/verify-age/challenge`);
  if (!res.ok) throw new Error('Could not get a challenge from the server.');
  const body = (await res.json()) as { challenge: string };
  return body.challenge;
}

async function getStatements(): Promise<CredentialStatements> {
  const res = await fetch(`${API}/verify-age/statement`);
  if (!res.ok) throw new Error('Could not get the age statement from the server.');
  const body = (await res.json()) as { statements: CredentialStatements };
  return body.statements;
}

/**
 * Run the full age check. Throws when the wallet is missing, the user
 * declines, or the proof cannot be produced (e.g. holder is under 18 —
 * the wallet refuses to build the proof). Returns the server verdict.
 */
export async function proveAge(): Promise<AgeProofOutcome> {
  const provider = await getProvider();
  const accountAddress = await connectAccount(provider);
  const challenge = await getChallenge();
  const statements = await getStatements();

  let presentation: VerifiablePresentation;
  try {
    presentation = await provider.requestVerifiablePresentation(challenge, statements);
  } catch (error) {
    throw new Error(
      'Age proof was not completed. The wallet only builds this proof when the holder is 18 or older — if you declined, or the identity does not satisfy the statement, verification stops here.',
      { cause: error },
    );
  }

  const res = await fetch(`${API}/verify-age`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountAddress, challenge, presentation }),
  });
  if (!res.ok) throw new Error('The server could not verify the proof.');
  const verdict = (await res.json()) as { verified: boolean; reason?: string };
  return { verified: verdict.verified, accountAddress, reason: verdict.reason };
}
