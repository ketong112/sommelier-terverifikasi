import { useState } from 'react';
import { verifyBadgeLive, type BadgeVerification } from '../lib/registry.js';
import type { AgentState } from '../lib/types.js';

interface AgentBadgeProps {
  agent: AgentState | null;
  demoMode: boolean;
}

export default function AgentBadge({ agent, demoMode }: AgentBadgeProps) {
  const [verification, setVerification] = useState<BadgeVerification | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runCheck() {
    if (!agent?.badge) return;
    setChecking(true);
    setError(null);
    try {
      setVerification(await verifyBadgeLive(agent.badge));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setChecking(false);
    }
  }

  const registered = agent?.status === 'registered';
  const explorerContractUrl = agent
    ? `${agent.explorerBase}/contract/${agent.registryContract.index}/${agent.registryContract.subindex}`
    : '';

  return (
    <section className="card">
      <h2>2 · The agent behind the counter</h2>
      {agent === null ? (
        <p>Loading agent state…</p>
      ) : (
        <>
          <p>
            <strong>{agent.name}</strong> — run by <strong>{agent.displayName}</strong> on Concordium{' '}
            {agent.network}.
          </p>
          {registered ? (
            <p className="success">
              ✓ Verified by Concordium — registered in the on-chain Agent Registry.
            </p>
          ) : (
            <p className="warning">
              ⏳ Pending registration — this agent is not on the registry yet. The badge below will
              appear once the owner completes registration; nothing here is faked.
            </p>
          )}
          <dl className="facts">
            <div>
              <dt>Agent Card</dt>
              <dd>
                <a href={`${import.meta.env.BASE_URL}.well-known/agent-card.json`} target="_blank" rel="noreferrer">
                  /.well-known/agent-card.json
                </a>
              </dd>
            </div>
            <div>
              <dt>Registry contract</dt>
              <dd>
                <a href={explorerContractUrl} target="_blank" rel="noreferrer">
                  CIS-8004 index {agent.registryContract.index} (testnet CCDExplorer)
                </a>
              </dd>
            </div>
            {agent.tokenId && (
              <div>
                <dt>Token ID</dt>
                <dd>
                  <code>{agent.tokenId}</code>
                </dd>
              </div>
            )}
            {agent.badge && (
              <div>
                <dt>Badge</dt>
                <dd>
                  <code>{agent.badge}</code>
                </dd>
              </div>
            )}
          </dl>
          {agent.badge && (
            <button className="secondary" disabled={checking || demoMode} onClick={runCheck}>
              {checking ? 'Verifying…' : 'Verify this card'}
            </button>
          )}
          {demoMode && agent.badge && (
            <p className="hint">Live verification is disabled in demo mode (SIMULATION).</p>
          )}
          {verification && (
            <p className={verification.check.badge_valid ? 'success' : 'error'}>
              {verification.check.badge_valid
                ? `✓ Badge valid — card hash matches the on-chain anchor (match: ${String(verification.verify.match ?? 'n/a')}).`
                : `✗ Badge check failed: ${JSON.stringify(verification.check.issues ?? verification.check)}`}
            </p>
          )}
          {error && <p className="error">{error}</p>}
        </>
      )}
    </section>
  );
}
