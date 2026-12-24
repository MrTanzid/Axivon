export const CHART_PLATFORM_URL = 'https://pravex.app/chart/?s=REF:XAUUSD&i=15m';

const chartUrl = new URL(CHART_PLATFORM_URL);

/**
 * Same-origin proxy path for the Pravex chart. Served by the Vite dev proxy
 * (vite.config.ts) locally and by the Pravex reverse proxy function
 * (api/pravex-proxy.ts) in production.
 */
export const CHART_PLATFORM_EMBED_PATH = `${chartUrl.pathname}${chartUrl.search}`;
