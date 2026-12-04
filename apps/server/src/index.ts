/**
 * Verified Sommelier — server entrypoint (long-running process).
 *
 * The Express app itself lives in app.ts so the same app can also run as
 * a Vercel serverless function (see api/index.ts). All routes are defined
 * in app.ts; this file only binds the port.
 */
import app from './app.js';
import { config, facilitatorConfigured } from './config.js';
import { publicAgentState } from './app.js';

app.listen(config.port, () => {
  console.log(`Verified Sommelier server listening on http://localhost:${config.port} (testnet)`);
  console.log(`  facilitator configured: ${facilitatorConfigured()}`);
  console.log(`  agent status: ${publicAgentState().status}`);
});
