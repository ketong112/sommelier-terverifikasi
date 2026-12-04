/**
 * Vercel serverless entrypoint (project Root Directory = apps/server).
 *
 * The same Express app that `npm start` runs locally is exported here as
 * the function handler — no second implementation, no drift. Vercel maps
 * this file to the /api route; vercel.json rewrites every /api/* request
 * to it (see the rewrite note below).
 *
 * URL handling: vercel.json rewrites `/api/:path*` to the BARE function
 * route `/api/index` — the destination must NOT carry the captured path
 * (`/api/index/:path*` was the old bug: that path matches no function
 * file, so Vercel 404'd before the function ever ran). The function
 * receives the ORIGINAL request path (`/api/health`, ...), so the Express
 * routes (defined as /api/...) match directly. The strip below only fires
 * for a direct hit on `/api/index` itself, where Express has no route.
 * (Proven live 4 Dec 2026: `/api/health` was a Vercel 404 with the
 * `:path*` destination, and 200 once the destination became `/api/index`.)
 *
 * Serverless notes (hosting details: README, "Host the server on Vercel"):
 * - Cold starts: the first request after idle takes a few seconds while
 *   Node + @concordium/web-sdk load. Subsequent requests reuse the warm
 *   instance.
 * - In-memory state (age challenges, claimed tx hashes) is per-instance:
 *   the challenge -> verify round-trip normally hits the same warm
 *   instance seconds later, but after a cold start between the two calls
 *   the verify fails with `bad_or_expired_challenge` and the user just
 *   retries once. Same caveat for the double-claim guard.
 * - Hobby plan functions time out at 10s. Endpoints that call the
 *   testnet node / MCP server can exceed that on a slow network — see the
 *   timeout notes in README step 5.
 */
import type { Request, Response } from 'express';
import app from '../src/app.js';

export default function handler(req: Request, res: Response): void {
  const url = req.url ?? '';
  if (url === '/api/index' || url.startsWith('/api/index/')) {
    req.url = url.replace(/^\/api\/index/, '/api');
  }
  app(req, res);
}
