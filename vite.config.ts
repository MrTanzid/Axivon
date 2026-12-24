import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { processParseMt5Screenshot, type ParseScreenshotRequestBody } from './api/parse-mt5-screenshot';
import { processAiMarketAnalysis, type MarketAnalysisRequest } from './api/ai-market-analysis';
import passimpayCheckoutHandler from './api/passimpay-checkout';
import passimpayWebhookHandler from './api/passimpay-webhook';
import claimPurchaseHandler from './api/claim-purchase';
import type { NodeLikeRequest, NodeLikeResponse } from './api/_lib/security';

function localScreenshotApiPlugin(): Plugin {
  return {
    name: 'local-mt5-screenshot-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      server.middlewares.use('/api/parse-mt5-screenshot', async (req, res, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
          return;
        }

        try {
          const decoder = new TextDecoder();
          let raw = '';
          for await (const chunk of req) {
            raw += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
          }
          raw += decoder.decode();
          const body = (raw ? JSON.parse(raw) : {}) as ParseScreenshotRequestBody;
          const authHeader =
            typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
          const result = await processParseMt5Screenshot(body, authHeader, env);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result.body));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Unable to process screenshot request.',
            })
          );
        }
      });
    },
  };
}

function localAiMarketAnalysisPlugin(): Plugin {
  return {
    name: 'local-ai-market-analysis-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      server.middlewares.use('/api/ai-market-analysis', async (req, res, next) => {
        if (req.method !== 'POST') {
          if (req.method === 'OPTIONS') {
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
          return;
        }

        try {
          const decoder = new TextDecoder();
          let raw = '';
          for await (const chunk of req) {
            raw += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
          }
          raw += decoder.decode();
          const body = (raw ? JSON.parse(raw) : {}) as MarketAnalysisRequest;
          const authHeader =
            typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
          const result = await processAiMarketAnalysis(body, authHeader, env);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result.body));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : 'Unable to process market analysis request.',
            })
          );
        }
      });
    },
  };
}

function pravexChartProxy() {
  return {
    target: 'https://pravex.app',
    changeOrigin: true,
    configure(proxy: { on: (event: string, handler: (proxyRes: { headers: Record<string, unknown> }) => void) => void }) {
      proxy.on('proxyRes', (proxyRes) => {
        const csp = proxyRes.headers['content-security-policy'];
        if (typeof csp === 'string') {
          // The proxied chart is same-origin with AXIVON, but a few of its modules
          // still call https://pravex.app directly (CORS is open on those endpoints).
          proxyRes.headers['content-security-policy'] = csp.replace(
            "connect-src 'self'",
            "connect-src 'self' https://pravex.app"
          );
        }
      });
    },
  };
}

function localPravexChartDevPlugin(): Plugin {
  return {
    name: 'local-pravex-chart-dev',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '';
        if (req.method !== 'GET' || !/^\/chart\/assets\/worker-[^/]+\.js(?:\?|$)/.test(rawUrl)) {
          next();
          return;
        }
        try {
          const upstream = await fetch(`https://pravex.app${rawUrl}`, {
            signal: AbortSignal.timeout(10_000),
          });
          if (!upstream.ok) {
            next();
            return;
          }
          const source = await upstream.text();
          // On localhost Pravex's bundled worker tries to reach Pravex's private
          // local feed server (ws://127.0.0.1:8790/ws). Disable that branch in dev
          // so the chart uses its normal hosted HTTP endpoints like production.
          const patched = source.replace(
            /return [A-Za-z_$][\w$]*==="localhost"\|\|[A-Za-z_$][\w$]*==="127\.0\.0\.1"\?"ws:\/\/127\.0\.0\.1:8790\/ws":null/g,
            'return null'
          );
          if (patched === source) {
            next();
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(patched);
        } catch {
          next();
        }
      });
    },
  };
}

function localBillingApiPlugin(): Plugin {
  const routes: Array<[string, (req: NodeLikeRequest, res: NodeLikeResponse) => Promise<unknown>]> = [
    ['/api/passimpay-checkout', passimpayCheckoutHandler],
    ['/api/passimpay-webhook', passimpayWebhookHandler],
    ['/api/claim-purchase', claimPurchaseHandler],
  ];

  return {
    name: 'local-billing-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      for (const [path, handler] of routes) {
        server.middlewares.use(path, async (req, res, next) => {
          if (req.method !== 'POST' && req.method !== 'OPTIONS') {
            next();
            return;
          }
          try {
            await handler(req as unknown as NodeLikeRequest, res as unknown as NodeLikeResponse);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Unable to process billing request.',
              })
            );
          }
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    localScreenshotApiPlugin(),
    localAiMarketAnalysisPlugin(),
    localPravexChartDevPlugin(),
    localBillingApiPlugin(),
  ],
  server: {
    proxy: {
      '/chart': {
        ...pravexChartProxy(),
        ws: true,
      },
      '/api/ref': {
        target: 'https://pravex.app',
        changeOrigin: true,
      },
      '/api/app': {
        target: 'https://pravex.app',
        changeOrigin: true,
      },
      '/cdn-cgi': {
        target: 'https://pravex.app',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          supabase: ['@supabase/supabase-js'],
          parsers: ['cheerio', 'date-fns', 'date-fns-tz', 'zod'],
        },
      },
    },
  },
});
