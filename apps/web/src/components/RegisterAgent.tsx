import { useState } from 'react';
import { connectAccount, getProvider, type WalletApi } from '../lib/concordium.js';
import {
  OWNER_ACCOUNT_ADDRESS,
  REGISTER_CARD_URL,
  REGISTER_CONTRACT_INDEX,
  REGISTER_CONTRACT_SUBINDEX,
  REGISTER_MAX_ENERGY,
  REGISTER_METADATA_HASH_HEX,
  REGISTER_PARAMETER_HEX,
  REGISTER_RECEIVE_NAME,
  explorerTxUrl,
  prepareRegister,
  submitRegister,
  verifyPrepared,
} from '../lib/registerClient.js';

type Step = 'idle' | 'connecting' | 'ready' | 'preparing' | 'submitting' | 'done' | 'failed';

/**
 * Owner-only one-click agent registration (testnet).
 *
 * Collapsed by default so judges see the sommelier flow first. The owner
 * connects the Concordium Wallet for Web, the section refuses to proceed
 * unless the connected account is the owner account, and the wallet signs
 * and submits the CIS-8004 `register` transaction — the network fee is
 * sponsored by the facilitator, so the owner pays no gas. No seed phrase
 * or private key ever touches this page.
 */
export default function RegisterAgent({ registered }: { registered: boolean }) {
  const [step, setStep] = useState<Step>('idle');
  const [provider, setProvider] = useState<WalletApi | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const isOwner = account === OWNER_ACCOUNT_ADDRESS;

  async function connect() {
    setError(null);
    setStep('connecting');
    setProgress('Looking for the Concordium Wallet…');
    try {
      const found = await getProvider();
      const connected = await connectAccount(found);
      setProvider(found);
      setAccount(connected);
      if (connected !== OWNER_ACCOUNT_ADDRESS) {
        setError(
          `Connected account ${connected} is not the agent owner (${OWNER_ACCOUNT_ADDRESS}). ` +
            'Switch to the owner account in the wallet and try again.',
        );
        setStep('failed');
        return;
      }
      setStep('ready');
      setProgress('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not connect the wallet.');
      setStep('failed');
    }
  }

  async function register() {
    if (!provider || !account || !isOwner) return;
    setError(null);
    setStep('preparing');
    setProgress('Asking the server to prepare the sponsored register transaction…');
    try {
      const prepared = await prepareRegister(account);
      verifyPrepared(prepared);
      setStep('submitting');
      setProgress(
        'Please approve the register transaction in your wallet — the network fee is sponsored, you pay no gas…',
      );
      const hash = await submitRegister(provider, account, prepared);
      setTxHash(hash);
      setStep('done');
      setProgress('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
      setStep('failed');
    }
  }

  function retry() {
    setError(null);
    setProgress('');
    setStep(account && isOwner ? 'ready' : 'idle');
  }

  if (registered) {
    return (
      <details className="card">
        <summary>Owner: register this agent on-chain (testnet)</summary>
        <p className="success">This agent is already registered on-chain.</p>
      </details>
    );
  }

  return (
    <details className="card">
      <summary>Owner: register this agent on-chain (testnet)</summary>
      <p>
        One-click registration for the agent owner. The wallet signs and submits the CIS-8004{' '}
        <code>register</code> transaction — the network fee is sponsored by the facilitator, so
        you pay no gas. Your seed phrase and keys never leave the wallet.
      </p>

      {step === 'idle' && (
        <button className="secondary" onClick={connect}>
          Connect owner wallet
        </button>
      )}

      {(step === 'connecting' || step === 'preparing' || step === 'submitting') && (
        <p className="progress">{progress}</p>
      )}

      {account && (
        <dl className="facts">
          <div>
            <dt>Connected account</dt>
            <dd>
              <code>{account}</code>
              {isOwner ? ' — owner ✓' : ' — not the owner'}
            </dd>
          </div>
          <div>
            <dt>Registry contract</dt>
            <dd>
              <code>
                {REGISTER_CONTRACT_INDEX}/{REGISTER_CONTRACT_SUBINDEX}
              </code>{' '}
              (testnet)
            </dd>
          </div>
          <div>
            <dt>Receive function</dt>
            <dd>
              <code>{REGISTER_RECEIVE_NAME}</code>
            </dd>
          </div>
          <div>
            <dt>Max energy</dt>
            <dd>
              <code>{REGISTER_MAX_ENERGY}</code>
            </dd>
          </div>
          <div>
            <dt>Agent Card</dt>
            <dd>
              <a href={REGISTER_CARD_URL} target="_blank" rel="noreferrer">
                agent-card.json
              </a>
            </dd>
          </div>
          <div>
            <dt>Metadata hash</dt>
            <dd>
              <code title={REGISTER_METADATA_HASH_HEX}>
                {REGISTER_METADATA_HASH_HEX.slice(0, 16)}…
              </code>
            </dd>
          </div>
          <div>
            <dt>Network fee</dt>
            <dd>Sponsored by the facilitator — you pay no gas</dd>
          </div>
        </dl>
      )}

      {account && (
        <details>
          <summary className="hint">Show full register parameter (audit)</summary>
          <p>
            <code>{REGISTER_PARAMETER_HEX}</code>
          </p>
        </details>
      )}

      {step === 'ready' && isOwner && (
        <button className="primary" onClick={register}>
          Register this agent
        </button>
      )}

      {step === 'done' && txHash && (
        <>
          <p className="success">Registration submitted.</p>
          <dl className="facts">
            <div>
              <dt>Transaction</dt>
              <dd>
                <a href={explorerTxUrl(txHash)} target="_blank" rel="noreferrer">
                  <code>{txHash.slice(0, 16)}…</code> on CCDExplorer (testnet)
                </a>
              </dd>
            </div>
          </dl>
          <p className="hint">
            Once the transaction is finalized, the new agent NFT&apos;s token id will be looked up
            afterwards (verify-agent-card) and the badge above will flip to registered.
          </p>
        </>
      )}

      {step === 'failed' && error && (
        <>
          <p className="error">{error}</p>
          <button className="secondary" onClick={retry}>
            Try again
          </button>
        </>
      )}
    </details>
  );
}
