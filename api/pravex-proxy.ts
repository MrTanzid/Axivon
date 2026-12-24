import type { NodeLikeRequest, NodeLikeResponse } from './_lib/security.js';

interface ProxyRequest extends NodeLikeRequest {
  url?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ProxyResponse extends NodeLikeResponse {
  end(body?: string | Uint8Array): void;
}

const UPSTREAM_ORIGIN = 'https://pravex.app';
const UPSTREAM_TIMEOUT_MS = 20_000;
const MAX_REQUEST_BODY_BYTES = 256 * 1024;
const ALLOWED_PATH_PREFIXES = ['/chart', '/api/ref/', '/api/app/', '/cdn-cgi/'];

// Upstream headers that describe its transfer encoding or set cookies we do not want.
// Everything else that matters is copied through from the whitelist below.
const ALLOWED_RESPONSE_HEADERS = new Set([
  'access-control-allow-headers',
  'access-control-allow-methods',
  'access-control-allow-origin',
  'access-control-max-age',
  'cache-control',
  'content-disposition',
  'content-type',
  'location',
  'permissions-policy',
  'referrer-policy',
  'vary',
  'x-content-type-options',
]);

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

function getQueryValue(value: string | string[] | undefined): string | undefined {
  return firstValue(value);
}

function isAllowedPath(pathname: string): boolean {
  if (pathname.includes('..') || pathname.includes('\\')) return false;
  return ALLOWED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`)
  );
}

function resolveTarget(req: ProxyRequest): string | null {
  let requestUrl: URL;
  try {
    requestUrl = new URL(req.url || '/', 'https://axivon.local');
  } catch {
    return null;
  }

  const queryPath =
    requestUrl.searchParams.get('path') ?? getQueryValue(req.query?.path);
  const rawPath = (queryPath ?? requestUrl.pathname ?? '').trim();
  const pathname = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;

  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (!isAllowedPath(decodedPath)) return null;

  // Pravex serves a 308 redirect from /chart to /chart/; normalize here to avoid
  // an extra round-trip that can hit SPA fallback routes.
  if (decodedPath === '/chart') {
    decodedPath = '/chart/';
  }

  requestUrl.searchParams.delete('path');
  const search = requestUrl.searchParams.toString();
  const upstream = new URL(`${decodedPath}${search ? `?${search}` : ''}`, UPSTREAM_ORIGIN);

  if (upstream.origin !== UPSTREAM_ORIGIN) return null;
  return upstream.toString();
}

async function readRequestBody(req: ProxyRequest): Promise<Uint8Array | undefined> {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return undefined;

  const chunks: Uint8Array[] = [];
  let total = 0;
  const encoder = new TextEncoder();

  for await (const chunk of req) {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    total += bytes.byteLength;
    if (total > MAX_REQUEST_BODY_BYTES) {
      throw new Error('Request body too large.');
    }
    chunks.push(bytes);
  }

  if (total === 0) return undefined;

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
  const upstreamUrl = resolveTarget(req);
  if (!upstreamUrl) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Not found.' }));
    return;
  }

  const method = (req.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'POST', 'OPTIONS'].includes(method)) {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  let body: Uint8Array | undefined;
  try {
    body = await readRequestBody(req);
  } catch {
    res.statusCode = 413;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Request body too large.' }));
    return;
  }

  const upstreamHeaders = new Headers();
  const accept = firstValue(req.headers.accept);
  if (accept) upstreamHeaders.set('accept', accept);
  const contentType = firstValue(req.headers['content-type']);
  if (contentType && body) upstreamHeaders.set('content-type', contentType);

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method,
      headers: upstreamHeaders,
      body: body ? (body as unknown as BodyInit) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Charting platform is unavailable.' }));
    return;
  }

  res.statusCode = upstream.status;

  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'content-security-policy') {
      // The proxied chart is same-origin with AXIVON, but a few of its modules
      // still call https://pravex.app directly (CORS is open on those endpoints).
      res.setHeader(
        'Content-Security-Policy',
        value.replace("connect-src 'self'", "connect-src 'self' https://pravex.app")
      );
      return;
    }
    if (ALLOWED_RESPONSE_HEADERS.has(lower)) {
      res.setHeader(key, value);
    }
  });

  if (method === 'HEAD') {
    res.end();
    return;
  }

  const responseBody = new Uint8Array(await upstream.arrayBuffer());
  res.end(responseBody);
}
