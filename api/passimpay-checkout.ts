import crypto from 'node:crypto';
import {
  applyApiSecurityHeaders,
  checkRateLimit,
  getClientIp,
  isTrustedPassimPayUrl,
  readBoundedJsonBody,
  verifyAuthenticatedUser,
  type NodeLikeRequest,
  type NodeLikeResponse,
} from './_lib/security.js';

export const PLAN_AMOUNTS_USD = {
  pro: {
    monthly: 6.65,
    yearly: 66.5,
  },
} as const;

const UPSTREAM_TIMEOUT_MS = 15_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sendJson(res: NodeLikeResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export function buildPassimPaySignature(
  platformId: number,
  payloadJson: string,
  apiKey: string
): string {
  return crypto
    .createHmac('sha256', apiKey)
    .update(`${platformId};${payloadJson};${apiKey}`)
    .digest('hex');
}

function getAuthHeader(req: NodeLikeRequest): string | undefined {
  const value = req.headers.authorization ?? req.headers.Authorization;
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
}

export default async function handler(req: NodeLikeRequest, res: NodeLikeResponse) {
  const { originAllowed } = applyApiSecurityHeaders(req, res);
  if (!originAllowed) {
    return sendJson(res, 403, { error: 'Origin not allowed.' });
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await readBoundedJsonBody(req, 8 * 1024);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return sendJson(res, 400, { error: 'Invalid JSON body.' });
    }
    body = parsed as Record<string, unknown>;
  } catch (err) {
    const msg =
      err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE'
        ? 'Request payload too large.'
        : 'Invalid JSON body.';
    return sendJson(res, 400, { error: msg });
  }

  const ip = getClientIp(req);
  const ipRate = checkRateLimit(`passimpay-checkout-ip:${ip}`, 15, 60_000);
  if (!ipRate.allowed) {
    res.setHeader('Retry-After', String(ipRate.retryAfterSeconds));
    return sendJson(res, 429, { error: 'Too many checkout attempts. Please wait a moment.' });
  }

  const authHeader = getAuthHeader(req);
  let userId: string | null = null;
  let buyerEmail: string | null = null;

  if (authHeader) {
    const authResult = await verifyAuthenticatedUser(
      authHeader,
      process.env,
      'Please sign in before upgrading your plan.'
    );
    if (!authResult.ok) {
      return sendJson(res, authResult.status, { error: authResult.message });
    }
    userId = authResult.userId;
    buyerEmail = authResult.email ? authResult.email.trim().toLowerCase() : null;
  } else {
    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!rawEmail || rawEmail.length > 254 || !EMAIL_PATTERN.test(rawEmail)) {
      return sendJson(res, 400, {
        error: 'Please enter a valid email address to continue to checkout.',
      });
    }
    buyerEmail = rawEmail;
  }

  const targetRate = checkRateLimit(
    `passimpay-checkout-target:${userId ?? buyerEmail ?? ip}`,
    6,
    60_000
  );
  if (!targetRate.allowed) {
    res.setHeader('Retry-After', String(targetRate.retryAfterSeconds));
    return sendJson(res, 429, { error: 'Too many checkout attempts. Please wait a moment.' });
  }

  const plan = body.plan === 'pro' ? 'pro' : null;
  const interval = body.interval === 'monthly' || body.interval === 'yearly' ? body.interval : null;
  if (!plan || !interval) {
    return sendJson(res, 400, { error: 'Invalid plan or billing interval.' });
  }

  const platformIdRaw = (process.env.PASSIMPAY_PLATFORM_ID || '').trim();
  const apiKey = (process.env.PASSIMPAY_API_KEY || '').trim();
  const platformId = Number(platformIdRaw);

  if (!platformIdRaw || !Number.isInteger(platformId) || platformId <= 0 || !apiKey) {
    return sendJson(res, 503, {
      error: 'PassimPay billing is not configured on the server yet.',
    });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const hasSupabaseAdmin = Boolean(
    supabaseUrl && serviceKey && !supabaseUrl.includes('your-project-ref')
  );

  // Fail closed so customers are never sent to pay for an order that cannot be tracked and fulfilled.
  if (!hasSupabaseAdmin) {
    return sendJson(res, 503, {
      error: 'Billing database is not configured on the server yet.',
    });
  }

  const amountUsd = PLAN_AMOUNTS_USD[plan][interval];
  const orderId = `axv_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  const nowIso = new Date().toISOString();

  // Persist pending order BEFORE creating the hosted PassimPay invoice.
  try {
    const createOrderRes = await fetch(`${supabaseUrl}/rest/v1/billing_orders`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        order_id: orderId,
        user_id: userId,
        buyer_email: buyerEmail,
        plan,
        billing_interval: interval,
        amount_usd: amountUsd,
        status: 'pending',
        created_at: nowIso,
        updated_at: nowIso,
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!createOrderRes.ok) {
      return sendJson(res, 502, {
        error: 'Unable to initialize billing order. Please try again.',
      });
    }
  } catch {
    return sendJson(res, 502, {
      error: 'Unable to reach billing database. Please try again.',
    });
  }

  const payload = {
    platformId,
    orderId,
    amount: amountUsd.toFixed(2),
    type: 1,
  };
  const payloadJson = JSON.stringify(payload);
  const signature = buildPassimPaySignature(platformId, payloadJson, apiKey);

  let passimData: { result?: number; url?: string; message?: string; error?: string };
  try {
    const ppRes = await fetch('https://api.passimpay.io/v2/createorder', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-signature': signature,
      },
      body: payloadJson,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    passimData = (await ppRes.json().catch(() => ({}))) as typeof passimData;

    if (
      !ppRes.ok ||
      passimData.result === 0 ||
      !passimData.url ||
      !isTrustedPassimPayUrl(passimData.url)
    ) {
      await fetch(
        `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(orderId)}`,
        {
          method: 'PATCH',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal',
          },
          body: JSON.stringify({ status: 'failed', updated_at: new Date().toISOString() }),
          signal: AbortSignal.timeout(5_000),
        }
      ).catch(() => {});

      const safeMessage =
        process.env.NODE_ENV === 'production'
          ? 'Unable to create PassimPay invoice. Please try again.'
          : passimData.message || passimData.error || 'Unable to create PassimPay invoice.';
      return sendJson(res, 502, { error: safeMessage });
    }
  } catch {
    await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ status: 'failed', updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(5_000),
      }
    ).catch(() => {});
    return sendJson(res, 502, { error: 'Failed to connect to PassimPay.' });
  }

  // Record the hosted checkout URL (non-fatal if PATCH fails since order already exists).
  await fetch(
    `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(orderId)}`,
    {
      method: 'PATCH',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        payment_url: passimData.url,
        updated_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(5_000),
    }
  ).catch(() => {});

  return sendJson(res, 200, {
    orderId,
    paymentUrl: passimData.url,
    amountUsd,
    plan,
    interval,
  });
}
