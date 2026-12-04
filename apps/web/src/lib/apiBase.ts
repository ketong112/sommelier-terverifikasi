/**
 * Base URL for the Sommelier server API.
 *
 * Local dev: VITE_API_BASE_URL is unset -> API is the relative '/api',
 * which the Vite dev server proxies to http://localhost:3001
 * (see vite.config.ts).
 *
 * Deployed (GitHub Pages): build with VITE_API_BASE_URL set to the public
 * server URL, e.g. https://<name>.vercel.app — every API client then calls
 * <server>/api/... instead of the Pages origin. Never hardcode a URL here;
 * the value is injected at build time.
 */
const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
export const API_BASE_URL = raw.replace(/\/+$/, '');
export const API = `${API_BASE_URL}/api`;
