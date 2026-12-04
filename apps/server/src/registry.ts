/**
 * Agent Registry access: hosted MCP server (raw JSON-RPC over fetch, no MCP
 * SDK) + the REST twins the UI uses to verify a badge live.
 *
 * MCP responses arrive either as plain JSON or as Streamable-HTTP SSE
 * (`data: {...}` lines). Tool results are MCP content blocks:
 * `result.structuredContent` or `JSON.parse(result.content[0].text)`.
 * The MCP default network is mainnet — every call pins network:'testnet'.
 */
import { config } from './config.js';

const MCP_URL = config.mcpEndpoint;
const REST_BASE = config.mcpRestBase;
const NETWORK = 'testnet' as const;

export interface McpToolResult {
  [key: string]: unknown;
}

interface JsonRpcResponse {
  jsonrpc?: string;
  id?: number | string;
  result?: {
    content?: Array<{ type?: string; text?: string }>;
    structuredContent?: Record<string, unknown>;
    isError?: boolean;
  };
  error?: { code?: number; message?: string };
}

/** Parse a Streamable-HTTP body: plain JSON, or SSE `data:` lines. */
function parseJsonRpcBody(text: string): JsonRpcResponse {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('MCP: empty response');
  if (trimmed.startsWith('{')) return JSON.parse(trimmed) as JsonRpcResponse;
  const dataLine = trimmed
    .split('\n')
    .find((line) => line.startsWith('data: '));
  if (!dataLine) throw new Error('MCP: no data line in SSE response');
  return JSON.parse(dataLine.slice('data: '.length)) as JsonRpcResponse;
}

async function mcpCall<T>(method: string, params: Record<string, unknown>): Promise<T> {
  const res = await fetch(MCP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
  });
  if (!res.ok) throw new Error(`MCP HTTP ${res.status} calling ${method}`);
  const body = parseJsonRpcBody(await res.text());
  if (body.error) throw new Error(`MCP error (${method}): ${body.error.message ?? JSON.stringify(body.error)}`);
  const result = body.result;
  if (!result) throw new Error(`MCP: no result for ${method}`);
  if (result.isError) {
    throw new Error(`MCP tool error (${method}): ${JSON.stringify(result.content ?? result)}`);
  }
  if (result.structuredContent) return result.structuredContent as T;
  const text = result.content?.[0]?.text;
  if (typeof text === 'string') return JSON.parse(text) as T;
  // Some calls (e.g. tools/list) return their payload directly in `result`.
  return result as unknown as T;
}

/** List all tools + their input schemas (useful for debugging). */
export function listTools(): Promise<unknown> {
  return mcpCall('tools/list', {});
}

/** Call one registry tool. Always pins network:'testnet'. */
export function callTool<T>(name: string, args: Record<string, unknown>): Promise<T> {
  return mcpCall<T>('tools/call', { name, arguments: { ...args, network: NETWORK } });
}

// --- Typed wrappers for the tools this project uses ---

export interface AgentCardBuild {
  agent_card_json: string;
  metadata_hash_hex: string;
  token_address?: string;
}

export function buildAgentCard(args: {
  name: string;
  description: string;
  agent_uri: string;
  owner_account: string;
  token_id?: string;
  skills: Array<{ id: string; name: string; description: string; tags: string[] }>;
  provider?: { organization: string; url: string };
  documentation_url?: string;
}): Promise<AgentCardBuild> {
  return callTool<AgentCardBuild>('build_agent_card', args);
}

export interface RegisterBuild {
  contract_address: { index: number; subindex: number };
  receive_name: string;
  parameter_hex: string;
  suggested_energy?: number;
}

export function buildRegister(args: {
  agent_uri: string;
  metadata_hash_hex: string;
  sender: string;
}): Promise<RegisterBuild> {
  return callTool<RegisterBuild>('build_register', args);
}

export interface VerifyCardResult {
  match?: boolean;
  [key: string]: unknown;
}

export function verifyAgentCard(args: { token_id: string }): Promise<VerifyCardResult> {
  return callTool<VerifyCardResult>('verify_agent_card', args);
}

export interface AgentLookup {
  token_address?: string;
  token_id?: number | string;
  owner_account?: string;
  agent_wallet?: string | null;
  agent_uri?: string | null;
  status?: string;
  [key: string]: unknown;
}

export function agentByTokenAddress(tokenAddress: string): Promise<AgentLookup> {
  return callTool<AgentLookup>('agent_by_token_address', { token_address: tokenAddress });
}

export function networkStatus(): Promise<Record<string, unknown>> {
  return callTool<Record<string, unknown>>('network_status', {});
}

// --- REST twins (no MCP client needed; used by the UI + server health) ---

export interface BadgeCheck {
  badge_valid?: boolean;
  network?: string;
  issues?: unknown[];
  [key: string]: unknown;
}

export async function checkBadge(badge: string): Promise<BadgeCheck> {
  const res = await fetch(
    `${REST_BASE}/check-badge/${encodeURIComponent(badge)}?network=${NETWORK}`,
  );
  if (!res.ok) throw new Error(`Badge check HTTP ${res.status}`);
  return (await res.json()) as BadgeCheck;
}

export async function verifyAgentCardRest(badge: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${REST_BASE}/verify-agent-card/${encodeURIComponent(badge)}`);
  if (!res.ok) throw new Error(`Verify-agent-card HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

export async function health(): Promise<boolean> {
  try {
    // Bound the wait: on serverless (Vercel Hobby, 10s function limit) an
    // unbounded fetch could outlive the function and return a bare 504.
    const res = await fetch(`${REST_BASE.replace(/\/v1$/, '')}/healthz`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { ok?: boolean };
    return body.ok === true;
  } catch {
    return false;
  }
}
