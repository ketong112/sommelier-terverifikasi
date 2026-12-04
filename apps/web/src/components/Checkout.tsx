import { useState } from 'react';
import type { WalletApi } from '../lib/concordium.js';
import type { RecommendationRequest, RecommendationResult } from '../lib/types.js';
import { fetchUnpaid, payWithWallet, type PaymentRequired } from '../lib/x402Client.js';
import { mockRecommendation } from '../lib/demoMock.js';

type Step = 'form' | 'challenge' | 'paying' | 'failed';

interface CheckoutProps {
  accountAddress: string | null;
  provider: WalletApi | null;
  demoMode: boolean;
  onPaid: (result: RecommendationResult) => void;
}

export default function Checkout({ accountAddress, provider, demoMode, onPaid }: CheckoutProps) {
  const [dish, setDish] = useState('grilled salmon');
  const [occasion, setOccasion] = useState('date night');
  const [style, setStyle] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [step, setStep] = useState<Step>('form');
  const [challenge, setChallenge] = useState<PaymentRequired | null>(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);

  const request: RecommendationRequest = {
    dish: dish.trim() || undefined,
    occasion: occasion.trim() || undefined,
    style: style || undefined,
    maxPriceEur: maxPrice.trim() ? Number(maxPrice) : undefined,
  };

  async function checkPrice() {
    setError(null);
    setStep('challenge');
    setProgress('Asking the server for a recommendation without paying…');
    try {
      const { status, body } = await fetchUnpaid(request);
      if (status !== 402) {
        setError(`Expected HTTP 402, got ${status}. The paywall did not answer as x402 requires.`);
        setStep('failed');
        return;
      }
      setChallenge(body as PaymentRequired);
      setProgress('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the server.');
      setStep('failed');
    }
  }

  async function payDemo() {
    setStep('paying');
    setProgress('Simulating a 1 CCD payment (SIMULATION — no chain, no wallet)…');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    onPaid(mockRecommendation(request));
  }

  async function payReal() {
    if (!accountAddress || !provider) {
      setError('Connect the wallet first (step 1).');
      setStep('failed');
      return;
    }
    setStep('paying');
    setError(null);
    try {
      const result = await payWithWallet(request, accountAddress, provider, setProgress);
      onPaid(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed.');
      setStep('failed');
    }
  }

  const firstAccept = challenge?.accepts?.[0];

  return (
    <section className="card">
      <h2>3 · Get the recommendation — 1 CCD</h2>
      <p>
        Tell the sommelier what you are eating and the occasion. The premium recommendation costs{' '}
        <strong>1 CCD</strong> over x402 — and the network fee is sponsored by the facilitator, so
        you pay no gas. You never need to hold CCD for fees.
      </p>

      <label>
        Dish or craving
        <input value={dish} onChange={(e) => setDish(e.target.value)} placeholder="e.g. grilled salmon" />
      </label>
      <label>
        Occasion
        <input value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="e.g. date night" />
      </label>
      <label>
        Preferred style
        <select value={style} onChange={(e) => setStyle(e.target.value)}>
          <option value="">No preference</option>
          <option value="red">Red</option>
          <option value="white">White</option>
          <option value="rose">Rosé</option>
          <option value="sparkling">Sparkling</option>
          <option value="dessert">Dessert</option>
        </select>
      </label>
      <label>
        Max bottle price (EUR, optional)
        <input
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="e.g. 30"
          inputMode="decimal"
        />
      </label>

      {step === 'form' && (
        <button className="primary" onClick={checkPrice}>
          Check the price (expect a 402)
        </button>
      )}

      {challenge && firstAccept && (
        <div className="challenge">
          <p>
            <strong>402 Payment Required</strong> — the server asks for:
          </p>
          <dl className="facts">
            <div>
              <dt>Amount</dt>
              <dd>
                {(Number(firstAccept.amount) / 1_000_000).toFixed(2)} {firstAccept.asset}
              </dd>
            </div>
            <div>
              <dt>Network</dt>
              <dd>
                <code>{firstAccept.network}</code>
              </dd>
            </div>
            <div>
              <dt>Pay to</dt>
              <dd>
                <code>{firstAccept.payTo}</code>
              </dd>
            </div>
            <div>
              <dt>Scheme</dt>
              <dd>
                <code>{firstAccept.scheme} (exact)</code>
              </dd>
            </div>
          </dl>
          {challenge.note && <p className="warning">{challenge.note}</p>}
          {step === 'challenge' && (
            <button className="primary" onClick={demoMode ? payDemo : payReal}>
              Pay 1 CCD{!demoMode && accountAddress ? ' with wallet' : ''}
            </button>
          )}
        </div>
      )}

      {step === 'paying' && <p className="progress">{progress}</p>}
      {step === 'challenge' && !challenge && progress && <p className="progress">{progress}</p>}
      {step === 'failed' && error && (
        <>
          <p className="error">{error}</p>
          <button className="secondary" onClick={() => setStep('form')}>
            Try again
          </button>
        </>
      )}
    </section>
  );
}
