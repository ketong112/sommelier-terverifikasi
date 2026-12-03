import { useState } from 'react';
import { proveAge } from '../lib/ageProof.js';

type AgeState =
  | { kind: 'idle' }
  | { kind: 'loading'; step: string }
  | { kind: 'verified'; account: string }
  | { kind: 'failed'; message: string };

interface AgeGateProps {
  onVerified: (accountAddress: string) => void;
  demoMode: boolean;
}

export default function AgeGate({ onVerified, demoMode }: AgeGateProps) {
  const [state, setState] = useState<AgeState>({ kind: 'idle' });

  async function runDemo() {
    setState({ kind: 'loading', step: 'Simulating a wallet age proof…' });
    await new Promise((resolve) => setTimeout(resolve, 900));
    setState({ kind: 'verified', account: 'demo-account (SIMULATION)' });
    onVerified('demo-account');
  }

  async function runReal() {
    setState({ kind: 'loading', step: 'Waiting for the wallet…' });
    try {
      const outcome = await proveAge();
      if (!outcome.verified) {
        setState({
          kind: 'failed',
          message: `The server did not accept the proof (${outcome.reason ?? 'unknown reason'}). No personal data was stored.`,
        });
        return;
      }
      setState({ kind: 'verified', account: outcome.accountAddress });
      onVerified(outcome.accountAddress);
    } catch (error) {
      setState({
        kind: 'failed',
        message: error instanceof Error ? error.message : 'Age verification failed.',
      });
    }
  }

  return (
    <section className="card">
      <h2>1 · Prove you are 18+</h2>
      <p>
        This cellar only serves adults. Your Concordium Wallet proves your age with a zero-knowledge
        ID proof — <strong>no personal data is stored</strong>, not even your date of birth. The
        server only learns one thing: <em>yes</em> or <em>no</em>.
      </p>
      {state.kind === 'verified' ? (
        <p className="success">
          ✓ Age verified{state.account.startsWith('demo') ? ' (SIMULATION)' : ''} — account{' '}
          <code>{state.account.slice(0, 12)}…{state.account.slice(-6)}</code>
        </p>
      ) : (
        <button
          className="primary"
          disabled={state.kind === 'loading'}
          onClick={demoMode ? runDemo : runReal}
        >
          {state.kind === 'loading' ? state.step : 'Prove your age with Concordium Wallet'}
        </button>
      )}
      {state.kind === 'failed' && <p className="error">{state.message}</p>}
      <p className="hint">
        Testnet identities are self-asserted (no documents needed on testnet), so this demo proves
        the <em>mechanism</em>. On mainnet the same proof is backed by a real identity check.
      </p>
    </section>
  );
}
