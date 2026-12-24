export interface NodeLikeRequest extends AsyncIterable<Uint8Array | string> {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface NodeLikeResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://www.axivon.cfd',
  'https://axivon.cfd',
]);

function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return val;
}

export function isOriginAllowed(
  origin: string | undefined,
  env: Record<string, string | undefined> = process.env
): boolean {
  if (!origin) return true; // Same-origin or server-to-server requests without Origin header
  const normalized = origin.trim().replace(/\/+$/, '');
  if (DEFAULT_ALLOWED_ORIGINS.has(normalized)) return true;

  const extra = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (extra.includes(normalized)) return true;

  for (const host of [
    env.VERCEL_URL,
    env.VERCEL_BRANCH_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const cleanHost = (host || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (cleanHost && normalized === `https://${cleanHost}`) {
      return true;
    }
  }

  const isProd = env.NODE_ENV === 'production' && env.VERCEL_ENV === 'production';
  if (!isProd) {
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
      return true;
    }
  }
  return false;
}

export function applyApiSecurityHeaders(
  req: NodeLikeRequest,
  res: NodeLikeResponse,
  env: Record<string, string | undefined> = process.env
): { originAllowed: boolean } {
  const origin = getHeaderValue(req.headers, 'origin');
  const allowed = isOriginAllowed(origin, env);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Vary', 'Origin');

  if (origin && allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin.trim().replace(/\/+$/, ''));
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '600');
  }

  return { originAllowed: allowed };
}

export function getClientIp(req: NodeLikeRequest): string {
  const xff = getHeaderValue(req.headers, 'x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = getHeaderValue(req.headers, 'x-real-ip');
  return realIp?.trim() || 'unknown';
}

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSeconds: number } {
  const cutoff = nowMs - windowMs;
  const bucket = rateBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? nowMs;
    const retryAfterMs = Math.max(1000, oldest + windowMs - nowMs);
    rateBuckets.set(key, bucket);
    return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
  }

  bucket.timestamps.push(nowMs);
  rateBuckets.set(key, bucket);

  // Prevent unbounded memory growth across many keys
  if (rateBuckets.size > 5000) {
    for (const [k, b] of rateBuckets) {
      if (b.timestamps.every((ts) => ts <= cutoff)) {
        rateBuckets.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitsForTests(): void {
  rateBuckets.clear();
}

export async function verifyAuthenticatedUser(
  authHeader: string | undefined,
  env: Record<string, string | undefined>,
  signInPrompt: string
): Promise<
  | { ok: true; userId: string; email?: string }
  | { ok: false; status: number; message: string }
> {
  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || '').trim();

  const isTestEnv =
    env.NODE_ENV === 'test' ||
    env.VITEST === 'true' ||
    (process.env.VITEST === 'true' && env.NODE_ENV !== 'production');
  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('your-project-ref')) {
    if (isTestEnv) {
      return { ok: true, userId: 'test-user' };
    }
    return {
      ok: false,
      status: 503,
      message: 'Authentication service is not configured on the server.',
    };
  }

  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, status: 401, message: signInPrompt };
  }

  let res: Response;
  try {
    res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return { ok: false, status: 502, message: 'Unable to verify authentication session.' };
  }

  if (!res.ok) {
    return { ok: false, status: 401, message: 'Invalid or expired session. Please sign in again.' };
  }

  const user = (await res.json().catch(() => null)) as {
    id?: string;
    email?: string;
    email_confirmed_at?: string | null;
    confirmed_at?: string | null;
  } | null;

  if (!user?.id) {
    return { ok: false, status: 401, message: 'Invalid or expired session. Please sign in again.' };
  }

  // Enforce email verification when Supabase provides confirmation metadata
  if ('email_confirmed_at' in user && !user.email_confirmed_at && !user.confirmed_at) {
    return {
      ok: false,
      status: 403,
      message: 'Please verify your email address before using this feature.',
    };
  }

  return { ok: true, userId: user.id, email: user.email };
}

export async function readBoundedJsonBody(
  req: NodeLikeRequest,
  maxBytes: number
): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new Error('PAYLOAD_TOO_LARGE');
      }
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const decoder = new TextDecoder();
  let raw = '';
  let totalBytes = 0;

  for await (const chunk of req) {
    const chunkBytes =
      typeof chunk === 'string' ? Buffer.byteLength(chunk, 'utf8') : chunk.byteLength;
    totalBytes += chunkBytes;
    if (totalBytes > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    raw += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true });
  }

  raw += decoder.decode();
  return raw ? JSON.parse(raw) : {};
}

export function validateImageMagicBytes(mimeType: string, cleanBase64: string): boolean {
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
    return false;
  }
  const normalized = cleanBase64.replace(/\s+/g, '');
  // Decode only the first 24 base64 chars (18 bytes) to inspect magic header
  const headerSlice = normalized.slice(0, 24);
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(Buffer.from(headerSlice, 'base64'));
  } catch {
    return false;
  }

  if (mimeType === 'image/png') {
    // 89 50 4E 47 0D 0A 1A 0A
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (mimeType === 'image/jpeg') {
    // FF D8 FF
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (mimeType === 'image/webp') {
    // RIFF....WEBP
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  return false;
}

export function isTrustedPassimPayUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return host === 'passimpay.io' || host.endsWith('.passimpay.io');
}

const ADMIN_EMAIL = 'admin@axivon.cfd';

export async function verifyProPlan(
  userId: string,
  email: string | undefined,
  env: Record<string, string | undefined> = process.env
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  if ((email ?? '').trim().toLowerCase() === ADMIN_EMAIL) {
    return { ok: true };
  }

  const supabaseUrl = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const isTestEnv =
    env.NODE_ENV === 'test' ||
    env.VITEST === 'true' ||
    (process.env.VITEST === 'true' && env.NODE_ENV !== 'production');

  if (!supabaseUrl || !serviceKey || supabaseUrl.includes('your-project-ref')) {
    if (isTestEnv) {
      return { ok: true };
    }
    return {
      ok: false,
      status: 503,
      message: 'Subscription verification is not configured on the server.',
    };
  }

  let res: Response;
  try {
    res = await fetch(
      `${supabaseUrl}/rest/v1/user_profiles?id=eq.${encodeURIComponent(userId)}&select=plan,plan_expires_at`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(10_000),
      }
    );
  } catch {
    return { ok: false, status: 502, message: 'Unable to verify subscription plan.' };
  }

  if (!res.ok) {
    return { ok: false, status: 502, message: 'Unable to verify subscription plan.' };
  }

  const rows = (await res.json().catch(() => [])) as Array<{
    plan?: string;
    plan_expires_at?: string | null;
  }>;
  const row = rows[0];
  if (!row || row.plan !== 'pro') {
    return {
      ok: false,
      status: 403,
      message: 'This feature requires an active Axivon Pro plan. Upgrade at /app/billing.',
    };
  }

  if (row.plan_expires_at) {
    const expiresMs = Date.parse(row.plan_expires_at);
    if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
      return {
        ok: false,
        status: 403,
        message: 'Your Axivon Pro plan has expired. Renew at /app/billing to continue.',
      };
    }
  }

  return { ok: true };
}

export function sanitizePromptToken(value: unknown, maxLen: number = 40): string {
  return String(value ?? '')
    .replace(/[\r\n\t`"'<>\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}
