import {
  applyApiSecurityHeaders,
  checkRateLimit,
  getClientIp,
  verifyAuthenticatedUser,
  type NodeLikeRequest,
  type NodeLikeResponse,
} from './_lib/security.js';

const UPSTREAM_TIMEOUT_MS = 15_000;

function sendJson(res: NodeLikeResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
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

  const ip = getClientIp(req);
  const ipRate = checkRateLimit(`claim-purchase-ip:${ip}`, 15, 60_000);
  if (!ipRate.allowed) {
    res.setHeader('Retry-After', String(ipRate.retryAfterSeconds));
    return sendJson(res, 429, { error: 'Too many requests.' });
  }

  const rawAuth = req.headers.authorization ?? req.headers.Authorization;
  const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : typeof rawAuth === 'string' ? rawAuth : undefined;

  const authResult = await verifyAuthenticatedUser(
    authHeader,
    process.env,
    'Please sign in to claim your purchase.'
  );
  if (!authResult.ok) {
    return sendJson(res, authResult.status, { error: authResult.message });
  }

  const userRate = checkRateLimit(`claim-purchase-user:${authResult.userId}`, 6, 60_000);
  if (!userRate.allowed) {
    res.setHeader('Retry-After', String(userRate.retryAfterSeconds));
    return sendJson(res, 429, { error: 'Too many requests.' });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const email = authResult.email?.trim().toLowerCase();

  if (!supabaseUrl || !serviceKey || supabaseUrl.includes('your-project-ref') || !email) {
    return sendJson(res, 200, { claimed: false });
  }

  // Only consider PAID, UNCLAIMED guest orders matching this verified user's email.
  let orderRes: Response;
  try {
    orderRes = await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?buyer_email=eq.${encodeURIComponent(email)}&status=eq.paid&user_id=is.null&claimed_at=is.null&order=created_at.desc&limit=1&select=order_id,billing_interval,paid_at,created_at,updated_at`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );
  } catch {
    return sendJson(res, 502, { error: 'Unable to check billing orders.' });
  }

  if (!orderRes.ok) {
    return sendJson(res, 502, { error: 'Unable to check billing orders.' });
  }

  const orders = (await orderRes.json().catch(() => [])) as Array<{
    order_id: string;
    billing_interval: 'monthly' | 'yearly';
    paid_at?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
  }>;
  const order = orders[0];
  if (!order) {
    return sendJson(res, 200, { claimed: false });
  }

  const now = new Date();
  const nowIso = now.toISOString();

  // Atomically claim the order so concurrent requests or replays can never double-grant Pro.
  let claimRes: Response;
  try {
    claimRes = await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(order.order_id)}&status=eq.paid&user_id=is.null&claimed_at=is.null`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          user_id: authResult.userId,
          claimed_at: nowIso,
          updated_at: nowIso,
        }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );
  } catch {
    return sendJson(res, 502, { error: 'Unable to claim purchase.' });
  }

  if (!claimRes.ok) {
    return sendJson(res, 502, { error: 'Unable to claim purchase.' });
  }

  const claimedRows = (await claimRes.json().catch(() => [])) as Array<{ order_id: string }>;
  if (claimedRows.length === 0) {
    return sendJson(res, 200, { claimed: false });
  }

  // Anchor the subscription period to when the order was actually paid (prevents delayed replay).
  const paidRef = order.paid_at || order.updated_at || order.created_at;
  const paidMs = paidRef ? Date.parse(paidRef) : now.getTime();
  const effectiveStartMs = Number.isFinite(paidMs) ? Math.min(paidMs, now.getTime()) : now.getTime();
  const days = order.billing_interval === 'yearly' ? 365 : 30;
  const orderExpiresMs = effectiveStartMs + days * 24 * 60 * 60 * 1000;

  if (orderExpiresMs <= now.getTime()) {
    return sendJson(res, 200, { claimed: true, expired: true, plan: 'free' });
  }

  let targetExpiresMs = orderExpiresMs;
  try {
    const profileCheck = await fetch(
      `${supabaseUrl}/rest/v1/user_profiles?id=eq.${encodeURIComponent(authResult.userId)}&select=plan,plan_expires_at`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );
    if (profileCheck.ok) {
      const profiles = (await profileCheck.json().catch(() => [])) as Array<{
        plan?: string;
        plan_expires_at?: string | null;
      }>;
      const existingExp = profiles[0]?.plan_expires_at
        ? Date.parse(profiles[0].plan_expires_at)
        : NaN;
      if (profiles[0]?.plan === 'pro' && Number.isFinite(existingExp) && existingExp > targetExpiresMs) {
        targetExpiresMs = existingExp + days * 24 * 60 * 60 * 1000;
      }
    }
  } catch {
    // Keep orderExpiresMs if profile read fails
  }

  let profileRes: Response;
  try {
    profileRes = await fetch(
      `${supabaseUrl}/rest/v1/user_profiles?id=eq.${encodeURIComponent(authResult.userId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          plan: 'pro',
          plan_interval: order.billing_interval,
          plan_expires_at: new Date(targetExpiresMs).toISOString(),
          updated_at: nowIso,
        }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );
  } catch {
    // Best-effort rollback so the user can retry claiming
    await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(order.order_id)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ user_id: null, claimed_at: null, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(5_000),
      }
    ).catch(() => {});
    return sendJson(res, 502, { error: 'Unable to activate Pro plan.' });
  }

  if (!profileRes.ok) {
    await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(order.order_id)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ user_id: null, claimed_at: null, updated_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(5_000),
      }
    ).catch(() => {});
    return sendJson(res, 502, { error: 'Unable to activate Pro plan.' });
  }

  return sendJson(res, 200, { claimed: true, plan: 'pro', interval: order.billing_interval });
}
