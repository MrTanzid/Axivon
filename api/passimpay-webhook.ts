import crypto from 'node:crypto';
import { getClientIp, type NodeLikeRequest, type NodeLikeResponse } from './_lib/security.js';

const UPSTREAM_TIMEOUT_MS = 15_000;
const MAX_WEBHOOK_BYTES = 64 * 1024;
const ORDER_ID_PATTERN = /^axv_[A-Za-z0-9_]{6,64}$/;
const HEX_SHA256_PATTERN = /^[a-f0-9]{64}$/;
const USD_LIKE_CURRENCIES = new Set(['USD', 'USDT', 'USDC', 'USDT_TRC20', 'USDT_ERC20', 'USDT_BEP20']);

function sendJson(res: NodeLikeResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

async function readRawBody(req: NodeLikeRequest, maxBytes: number): Promise<string> {
  if (typeof req.body === 'string') {
    if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    return req.body;
  }
  if (req.body && typeof req.body === 'object') {
    const serialized = JSON.stringify(req.body);
    if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    return serialized;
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
  return raw;
}

function safeHexEqual(a: string, b: string): boolean {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!HEX_SHA256_PATTERN.test(cleanA) || !HEX_SHA256_PATTERN.test(cleanB)) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(cleanA, 'hex'), Buffer.from(cleanB, 'hex'));
  } catch {
    return false;
  }
}

export function verifyPassimPayWebhookSignature(
  rawBody: string,
  headerSignature: string,
  apiKey: string,
  platformId?: string
): boolean {
  if (!rawBody || !headerSignature || !apiKey) return false;
  const directHmac = crypto.createHmac('sha256', apiKey).update(rawBody).digest('hex');
  if (safeHexEqual(directHmac, headerSignature)) return true;

  if (platformId) {
    const prefixedHmac = crypto
      .createHmac('sha256', apiKey)
      .update(`${platformId};${rawBody};${apiKey}`)
      .digest('hex');
    if (safeHexEqual(prefixedHmac, headerSignature)) return true;
  }

  return false;
}

export function isWebhookIpAllowed(
  clientIp: string,
  allowedIpsEnv: string | undefined
): boolean {
  const allowedList = (allowedIpsEnv ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (allowedList.length === 0) return true;
  return allowedList.includes(clientIp.trim());
}

/**
 * Validates the paid amount against the authoritative order amount when a USD-denominated
 * field is present in the webhook payload. Allows a small tolerance for PassimPay's $0.05
 * invoice amount rounding setting while blocking underpayment attacks.
 */
export function isPaidAmountSufficient(
  payload: Record<string, unknown>,
  expectedAmountUsd: number
): boolean {
  const explicitUsdRaw =
    payload.amount_usd ??
    payload.amountUsd ??
    payload.amountUSD ??
    payload.amount_fiat ??
    payload.amountFiat ??
    payload.order_amount;

  let candidate: unknown = explicitUsdRaw;
  if (candidate === undefined || candidate === null || candidate === '') {
    const currencyRaw = String(payload.currency ?? payload.ticker ?? '').trim().toUpperCase();
    if (currencyRaw && USD_LIKE_CURRENCIES.has(currencyRaw)) {
      candidate = payload.amount ?? payload.paid_amount ?? payload.sum;
    }
  }

  if (candidate === undefined || candidate === null || candidate === '') {
    return true;
  }

  const parsedAmount = Number(candidate);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return false;
  }

  const tolerance = Math.max(0.1, expectedAmountUsd * 0.02);
  return parsedAmount + tolerance >= expectedAmountUsd;
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return val ?? '';
}

export default async function handler(req: NodeLikeRequest, res: NodeLikeResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const clientIp = getClientIp(req);
  if (!isWebhookIpAllowed(clientIp, process.env.PASSIMPAY_WEBHOOK_ALLOWED_IPS)) {
    return sendJson(res, 403, { error: 'Webhook source IP not allowed.' });
  }

  const apiKey = (process.env.PASSIMPAY_API_KEY || '').trim();
  const platformId = (process.env.PASSIMPAY_PLATFORM_ID || '').trim();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!apiKey || !supabaseUrl || !serviceKey || supabaseUrl.includes('your-project-ref')) {
    return sendJson(res, 503, { error: 'Webhook dependencies not configured.' });
  }

  let rawBody: string;
  try {
    rawBody = await readRawBody(req, MAX_WEBHOOK_BYTES);
  } catch {
    return sendJson(res, 413, { error: 'Payload too large.' });
  }

  const signature = getHeader(req.headers, 'x-signature');
  if (!signature || !verifyPassimPayWebhookSignature(rawBody, signature, apiKey, platformId)) {
    return sendJson(res, 401, { error: 'Invalid webhook signature.' });
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return sendJson(res, 400, { error: 'Invalid JSON payload.' });
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON payload.' });
  }

  // Reject webhooks belonging to a different PassimPay platform.
  const payloadPlatformId = payload.platform_id ?? payload.platformId;
  if (
    platformId &&
    payloadPlatformId !== undefined &&
    payloadPlatformId !== null &&
    String(payloadPlatformId).trim() !== platformId
  ) {
    return sendJson(res, 403, { error: 'Platform ID mismatch.' });
  }

  const orderId = String(payload.order_id ?? payload.orderId ?? '').trim();
  const paymentId = String(payload.payment_id ?? payload.paymentId ?? payload.txhash ?? '')
    .trim()
    .slice(0, 256);
  const statusRaw = String(payload.status ?? '').trim().toLowerCase();

  if (!orderId || !ORDER_ID_PATTERN.test(orderId)) {
    return sendJson(res, 400, { error: 'Invalid or missing order_id.' });
  }

  const isPaid =
    statusRaw === 'paid' ||
    statusRaw === 'confirmed' ||
    statusRaw === 'completed' ||
    statusRaw === 'success';
  const isFailed =
    statusRaw === 'failed' || statusRaw === 'cancelled' || statusRaw === 'expired';

  // Fetch existing order from Supabase
  let orderRes: Response;
  try {
    orderRes = await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(orderId)}&select=order_id,user_id,plan,billing_interval,amount_usd,status,paid_at`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );
  } catch {
    return sendJson(res, 502, { error: 'Unable to reach billing database.' });
  }

  if (!orderRes.ok) {
    return sendJson(res, 502, { error: 'Unable to look up billing order.' });
  }

  const orders = (await orderRes.json().catch(() => [])) as Array<{
    order_id: string;
    user_id: string | null;
    plan: 'pro';
    billing_interval: 'monthly' | 'yearly';
    amount_usd: number | string;
    status: string;
    paid_at?: string | null;
  }>;
  const order = orders[0];

  if (!order) {
    return sendJson(res, 404, { error: 'Order not found.' });
  }

  // Monotonic idempotency: once an order is paid, never downgrade it or double-extend Pro access.
  if (order.status === 'paid') {
    return sendJson(res, 200, { ok: true, orderId, status: 'paid', idempotent: true });
  }

  if (isPaid && !isPaidAmountSufficient(payload, Number(order.amount_usd))) {
    await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(orderId)}&status=neq.paid`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          status: 'failed',
          passimpay_payment_id: paymentId || null,
          raw_payload: payload,
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    ).catch(() => {});
    return sendJson(res, 400, { error: 'Paid amount does not match order amount.' });
  }

  const nextStatus = isPaid ? 'paid' : isFailed ? 'failed' : order.status;
  const now = new Date();
  const nowIso = now.toISOString();

  // Atomic transition: only update if not already marked paid by a concurrent callback.
  let patchOrderRes: Response;
  try {
    patchOrderRes = await fetch(
      `${supabaseUrl}/rest/v1/billing_orders?order_id=eq.${encodeURIComponent(orderId)}&status=neq.paid`,
      {
        method: 'PATCH',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          status: nextStatus,
          passimpay_payment_id: paymentId || null,
          raw_payload: payload,
          ...(isPaid ? { paid_at: nowIso } : {}),
          updated_at: nowIso,
        }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }
    );
  } catch {
    return sendJson(res, 502, { error: 'Failed to update billing order.' });
  }

  if (!patchOrderRes.ok) {
    return sendJson(res, 502, { error: 'Failed to persist webhook status.' });
  }

  const updatedRows = (await patchOrderRes.json().catch(() => [])) as Array<{ order_id: string }>;
  if (updatedRows.length === 0) {
    return sendJson(res, 200, { ok: true, orderId, status: 'paid', idempotent: true });
  }

  if (isPaid && order.user_id) {
    const days = order.billing_interval === 'yearly' ? 365 : 30;

    // Fetch existing expiry so legitimate renewals stack cleanly instead of truncating remaining days.
    let baseMs = now.getTime();
    try {
      const existingProfileRes = await fetch(
        `${supabaseUrl}/rest/v1/user_profiles?id=eq.${encodeURIComponent(order.user_id)}&select=plan,plan_expires_at`,
        {
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        }
      );
      if (existingProfileRes.ok) {
        const profiles = (await existingProfileRes.json().catch(() => [])) as Array<{
          plan?: string;
          plan_expires_at?: string | null;
        }>;
        const existingExp = profiles[0]?.plan_expires_at
          ? Date.parse(profiles[0].plan_expires_at)
          : NaN;
        if (profiles[0]?.plan === 'pro' && Number.isFinite(existingExp) && existingExp > baseMs) {
          baseMs = existingExp;
        }
      }
    } catch {
      // Fall back to starting from now if lookup fails
    }

    const expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();

    let profileRes: Response;
    try {
      profileRes = await fetch(
        `${supabaseUrl}/rest/v1/user_profiles?id=eq.${encodeURIComponent(order.user_id)}`,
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
            plan_expires_at: expiresAt,
            updated_at: nowIso,
          }),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        }
      );
    } catch {
      // Revert paid status? Better to return 502 so PassimPay retries, and revert status=pending so retry executes grant.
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
          body: JSON.stringify({ status: 'pending', paid_at: null, updated_at: new Date().toISOString() }),
          signal: AbortSignal.timeout(5_000),
        }
      ).catch(() => {});
      return sendJson(res, 502, { error: 'Failed to activate Pro plan.' });
    }

    if (!profileRes.ok) {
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
          body: JSON.stringify({ status: 'pending', paid_at: null, updated_at: new Date().toISOString() }),
          signal: AbortSignal.timeout(5_000),
        }
      ).catch(() => {});
      return sendJson(res, 502, { error: 'Failed to activate Pro plan.' });
    }
  }

  return sendJson(res, 200, { ok: true, orderId, status: nextStatus });
}
