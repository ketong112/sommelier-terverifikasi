/**
 * Agent Registry lookups for the UI.
 * The browser talks to our own server, which talks to the hosted MCP
 * server / REST twins — the browser never needs MCP credentials (there
 * are none; the registry endpoints are public).
 */
import { API } from './apiBase.js';
import type { AgentState } from './types.js';

export async function fetchAgentState(): Promise<AgentState> {
  const res = await fetch(`${API}/agent`);
  if (!res.ok) throw new Error('Could not load the agent state.');
  return (await res.json()) as AgentState;
}

export interface BadgeVerification {
  badge: string;
  check: { badge_valid?: boolean; issues?: unknown[]; [key: string]: unknown };
  verify: { match?: boolean; [key: string]: unknown };
}

/** Live verification: badge validity + card hash vs the on-chain anchor. */
export async function verifyBadgeLive(badge: string): Promise<BadgeVerification> {
  const res = await fetch(`${API}/registry/verify/${encodeURIComponent(badge)}`);
  if (!res.ok) {
    const detail = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(detail.detail ?? `Badge verification failed (HTTP ${res.status}).`);
  }
  return (await res.json()) as BadgeVerification;
}
