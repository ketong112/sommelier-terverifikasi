import { useEffect, useState } from 'react';
import AgeGate from './components/AgeGate.js';
import AgentBadge from './components/AgentBadge.js';
import Checkout from './components/Checkout.js';
import RegisterAgent from './components/RegisterAgent.js';
import UpdateAgentCard from './components/UpdateAgentCard.js';
import { getProvider } from './lib/concordium.js';
import type { WalletApi } from './lib/concordium.js';
import { fetchAgentState } from './lib/registry.js';
import type { AgentState, RecommendationResult } from './lib/types.js';

export default function App() {
  const [demoMode, setDemoMode] = useState(false);
  const [account, setAccount] = useState<string | null>(null);
  const [provider, setProvider] = useState<WalletApi | null>(null);
  const [agent, setAgent] = useState<AgentState | null>(null);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [result, setResult] = useState<RecommendationResult | null>(null);

  useEffect(() => {
    fetchAgentState().then(setAgent).catch((err: unknown) => {
      setAgentError(err instanceof Error ? err.message : 'Could not load the agent state.');
    });
  }, []);

  useEffect(() => {
    if (demoMode) {
      setProvider(null);
      return;
    }
    getProvider()
      .then(setProvider)
      .catch(() => setProvider(null)); // wallet optional until step 1 runs
  }, [demoMode]);

  function handleVerified(address: string) {
    setAccount(address);
  }

  function handlePaid(paid: RecommendationResult) {
    setResult(paid);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetAll() {
    setAccount(null);
    setResult(null);
  }

  return (
    <main>
      <header>
        <h1>🍷 Verified Sommelier</h1>
        <p className="subtitle">
          A Concordium Trusted Agent. Prove you are 18+, meet the verified agent, pay 1 CCD — and
          get a sommelier recommendation. No personal data is ever stored.
        </p>
        <label className="demo-toggle">
          <input
            type="checkbox"
            checked={demoMode}
            onChange={(e) => {
              setDemoMode(e.target.checked);
              resetAll();
            }}
          />
          Demo mode (SIMULATION — walk the flow with mock data, no wallet needed)
        </label>
        {demoMode && (
          <p className="demo-banner">
            SIMULATION — demo mode is on. Nothing on this page is a real on-chain result: the age
            proof, the payment and the reservation below are all mocked so judges can see the flow
            without installing a wallet.
          </p>
        )}
      </header>

      {result ? (
        <section className="card result">
          <h2>Your recommendation{demoMode ? ' (SIMULATION)' : ''}</h2>
          {result.recommendations.map((rec) => (
            <article key={rec.wine.id} className="wine">
              <h3>
                {rec.wine.name} — €{rec.wine.bottlePriceEur}
              </h3>
              <p className="meta">
                {rec.wine.producer} · {rec.wine.region} · {rec.wine.grape}
                {rec.wine.vintage > 0 ? ` · ${rec.wine.vintage}` : ' · non-vintage'} · score{' '}
                {rec.score}/100
              </p>
              <p>{rec.reason}</p>
            </article>
          ))}
          <h3>Order summary</h3>
          <dl className="facts">
            <div>
              <dt>Reservation</dt>
              <dd>
                <code>{result.order.reservationRef}</code>
              </dd>
            </div>
            <div>
              <dt>Recommendation fee</dt>
              <dd>1 CCD (paid via x402, network fee sponsored)</dd>
            </div>
            {result.payment.txHash && (
              <div>
                <dt>Payment tx</dt>
                <dd>
                  <a href={result.payment.explorerUrl} target="_blank" rel="noreferrer">
                    <code>{result.payment.txHash.slice(0, 16)}…</code> on CCDExplorer
                  </a>
                </dd>
              </div>
            )}
          </dl>
          <p className="hint">{result.order.note}</p>
          <button className="secondary" onClick={resetAll}>
            Start over
          </button>
        </section>
      ) : (
        <>
          <AgeGate onVerified={handleVerified} demoMode={demoMode} />
          <AgentBadge agent={agent} demoMode={demoMode} />
          {agentError && <p className="error">Agent state could not be loaded: {agentError}</p>}
          {account || demoMode ? (
            <Checkout
              accountAddress={account}
              provider={provider}
              demoMode={demoMode}
              onPaid={handlePaid}
            />
          ) : (
            <section className="card locked">
              <h2>3 · Get the recommendation — 1 CCD</h2>
              <p>Complete the age check above to unlock checkout.</p>
            </section>
          )}
        </>
      )}

      {!demoMode && <RegisterAgent registered={agent?.status === 'registered'} />}
      {!demoMode && <UpdateAgentCard />}

      <footer>
        <p>
          Built for the Concordium Trusted Agents Hackathon (Encode Club). Runs on Concordium
          testnet. Components used: Verify and Access (Concordium ID), Agent Registry + Verified
          by Concordium badge, x402 payments with sponsored transactions. Source:{' '}
          <a
            href="https://github.com/ketong112/sommelier-terverifikasi"
            target="_blank"
            rel="noreferrer"
          >
            github.com/ketong112/sommelier-terverifikasi
          </a>
        </p>
      </footer>
    </main>
  );
}
