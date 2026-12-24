import {
  applyApiSecurityHeaders,
  checkRateLimit,
  getClientIp,
  readBoundedJsonBody,
  type NodeLikeRequest,
  type NodeLikeResponse,
} from './_lib/security.js';

const SYSTEME_API_BASE = 'https://api.systeme.io/api';
const UPSTREAM_TIMEOUT_MS = 10_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type MarketingSource = 'newsletter' | 'signup';

interface SystemeViolation {
  propertyPath?: string;
  message?: string;
}

interface SystemeErrorPayload {
  detail?: string;
  violations?: SystemeViolation[];
}

interface SystemeContact {
  id?: number;
  email?: string;
  unsubscribed?: boolean;
  tags?: Array<{ id?: number; name?: string }>;
}

interface SystemeContactListResponse {
  items?: SystemeContact[];
}

function sendJson(res: NodeLikeResponse, statusCode: number, body: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function parseTagId(raw: string | undefined): number | null {
  const trimmed = (raw || '').trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function resolveTagId(source: MarketingSource, env: Record<string, string | undefined>): number | null {
  const sourceSpecific =
    source === 'newsletter'
      ? env.SYSTEME_IO_NEWSLETTER_TAG_ID
      : env.SYSTEME_IO_SIGNUP_TAG_ID;
  return parseTagId(sourceSpecific) ?? parseTagId(env.SYSTEME_IO_TAG_ID);
}

function extractErrorText(payload: SystemeErrorPayload | null): string {
  if (!payload) return '';
  const parts: string[] = [];
  if (typeof payload.detail === 'string') parts.push(payload.detail);
  if (Array.isArray(payload.violations)) {
    for (const v of payload.violations) {
      if (typeof v?.message === 'string') parts.push(v.message);
    }
  }
  return parts.join(' ').toLowerCase();
}

export function isInvalidEmailError(payload: SystemeErrorPayload | null): boolean {
  const text = extractErrorText(payload);
  return (
    text.includes('invalid') ||
    text.includes('mx or a') ||
    text.includes('not a valid email')
  );
}

async function lookupContactByEmail(
  email: string,
  apiKey: string
): Promise<SystemeContact | null> {
  const res = await fetch(
    `${SYSTEME_API_BASE}/contacts?email=${encodeURIComponent(email)}`,
    {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    }
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as SystemeContactListResponse | null;
  const items = Array.isArray(data?.items) ? data.items : [];
  const normalized = email.toLowerCase();
  return items.find((c) => typeof c.email === 'string' && c.email.toLowerCase() === normalized) ?? null;
}

async function assignTagToContact(
  contactId: number,
  tagId: number,
  apiKey: string
): Promise<{ ok: boolean; status: number }> {
  const res = await fetch(`${SYSTEME_API_BASE}/contacts/${contactId}/tags`, {
    method: 'POST',
    headers: {
      'X-API-Key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ tagId }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (res.ok || res.status === 409) {
    return { ok: true, status: res.status };
  }
  if (res.status === 422) {
    const errPayload = (await res.json().catch(() => null)) as SystemeErrorPayload | null;
    const text = extractErrorText(errPayload);
    if (text.includes('already')) {
      return { ok: true, status: res.status };
    }
  }
  return { ok: false, status: res.status };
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
    const parsed = await readBoundedJsonBody(req, 4 * 1024);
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

  // Silently accept bot submissions that fill the hidden honeypot field.
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return sendJson(res, 200, { ok: true });
  }

  const ip = getClientIp(req);
  const ipRate = checkRateLimit(`subscribe-marketing-ip:${ip}`, 10, 60_000);
  if (!ipRate.allowed) {
    res.setHeader('Retry-After', String(ipRate.retryAfterSeconds));
    return sendJson(res, 429, { error: 'Too many requests. Please wait a moment and try again.' });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return sendJson(res, 400, { error: 'Please enter a valid email address.' });
  }

  const source: MarketingSource | null =
    body.source === 'newsletter' || body.source === 'signup' ? body.source : null;
  if (!source) {
    return sendJson(res, 400, { error: 'Invalid subscription source.' });
  }

  if (body.consent !== true) {
    return sendJson(res, 400, { error: 'Please confirm you agree to receive email updates.' });
  }

  const emailRate = checkRateLimit(`subscribe-marketing-email:${email}`, 3, 60_000);
  if (!emailRate.allowed) {
    res.setHeader('Retry-After', String(emailRate.retryAfterSeconds));
    return sendJson(res, 429, { error: 'Too many requests. Please wait a moment and try again.' });
  }

  const apiKey = (process.env.SYSTEME_IO_API_KEY || '').trim();
  if (!apiKey) {
    return sendJson(res, 503, {
      error: 'Marketing subscriptions are not configured on the server yet.',
    });
  }

  const tagId = resolveTagId(source, process.env);

  let contact: SystemeContact | null = null;
  try {
    const createRes = await fetch(`${SYSTEME_API_BASE}/contacts`, {
      method: 'POST',
      headers: {
        'X-API-Key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        email,
        locale: 'en',
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (createRes.ok) {
      contact = (await createRes.json().catch(() => null)) as SystemeContact | null;
    } else if (createRes.status === 422) {
      const errPayload = (await createRes.json().catch(() => null)) as SystemeErrorPayload | null;
      const existing = await lookupContactByEmail(email, apiKey);
      if (existing?.id) {
        contact = existing;
      } else if (isInvalidEmailError(errPayload)) {
        return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      } else {
        return sendJson(res, 502, {
          error: 'Unable to save your subscription right now. Please try again.',
        });
      }
    } else if (createRes.status === 429) {
      return sendJson(res, 429, {
        error: 'Too many requests. Please wait a moment and try again.',
      });
    } else {
      return sendJson(res, 502, {
        error: 'Unable to save your subscription right now. Please try again.',
      });
    }

    if (contact?.id && tagId && !contact.unsubscribed) {
      const alreadyTagged =
        Array.isArray(contact.tags) && contact.tags.some((t) => Number(t?.id) === tagId);
      if (!alreadyTagged) {
        const tagResult = await assignTagToContact(contact.id, tagId, apiKey);
        if (!tagResult.ok) {
          return sendJson(res, 502, {
            error: 'Your email was received, but tagging failed. Please try again later.',
          });
        }
      }
    }
  } catch {
    return sendJson(res, 502, {
      error: 'Unable to connect to the email service. Please try again.',
    });
  }

  return sendJson(res, 200, { ok: true });
}
