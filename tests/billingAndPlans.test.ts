import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FREE_MAX_ACTIVE_ACCOUNTS,
  canCreateActiveAccount,
  getEffectiveUserPlan,
  getPlanAmountUsd,
  isTrustedPassimPayUrl,
} from '../src/domain/planLimits';
import checkoutHandler, {
  PLAN_AMOUNTS_USD,
  buildPassimPaySignature,
} from '../api/passimpay-checkout';
import webhookHandler, {
  isPaidAmountSufficient,
  isWebhookIpAllowed,
  verifyPassimPayWebhookSignature,
} from '../api/passimpay-webhook';
import claimHandler from '../api/claim-purchase';
import { resetRateLimitsForTests, type NodeLikeRequest, type NodeLikeResponse } from '../api/_lib/security';
import type { UserProfile } from '../src/types/journal';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user-1',
    email: 'trader@example.com',
    displayName: 'Trader',
    timezone: 'UTC',
    plan: 'free',
    planInterval: null,
    planExpiresAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeMockReq(
  method: string,
  body: string | Record<string, unknown>,
  headers: Record<string, string> = {}
): NodeLikeRequest {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  const stream = Readable.from([Buffer.from(raw, 'utf8')]) as unknown as NodeLikeRequest;
  stream.method = method;
  stream.headers = headers;
  return stream;
}

function makeMockRes(): {
  res: NodeLikeResponse;
  getStatus: () => number;
  getJson: () => Record<string, unknown>;
} {
  let statusCode = 200;
  let body = '';
  const res: NodeLikeResponse = {
    statusCode: 200,
    setHeader() {},
    end(chunk?: string) {
      statusCode = this.statusCode;
      if (chunk) body += chunk;
    },
  };
  return {
    res,
    getStatus: () => statusCode,
    getJson: () => (body ? (JSON.parse(body) as Record<string, unknown>) : {}),
  };
}

describe('planLimits and PassimPay security controls', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetRateLimitsForTests();
    delete process.env.PASSIMPAY_API_KEY;
    delete process.env.PASSIMPAY_PLATFORM_ID;
    delete process.env.PASSIMPAY_WEBHOOK_ALLOWED_IPS;
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    delete process.env.VITE_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it('enforces 1 active account on Free plan and unlimited on active Pro plan', () => {
    const freeProfile = makeProfile({ plan: 'free' });
    expect(getEffectiveUserPlan(freeProfile)).toBe('free');
    expect(canCreateActiveAccount(freeProfile, 0)).toBe(true);
    expect(canCreateActiveAccount(freeProfile, FREE_MAX_ACTIVE_ACCOUNTS)).toBe(false);

    const proProfile = makeProfile({
      plan: 'pro',
      planInterval: 'monthly',
      planExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(getEffectiveUserPlan(proProfile)).toBe('pro');
    expect(canCreateActiveAccount(proProfile, 10)).toBe(true);

    const expiredPro = makeProfile({
      plan: 'pro',
      planInterval: 'monthly',
      planExpiresAt: '2020-01-01T00:00:00.000Z',
    });
    expect(getEffectiveUserPlan(expiredPro)).toBe('free');
    expect(canCreateActiveAccount(expiredPro, 1)).toBe(false);
  });

  it('computes authoritative Pro pricing amounts matching backend checkout', () => {
    expect(getPlanAmountUsd('pro', 'monthly')).toBe(6.65);
    expect(getPlanAmountUsd('pro', 'yearly')).toBe(66.5);
    expect(PLAN_AMOUNTS_USD.pro.monthly).toBe(6.65);
    expect(PLAN_AMOUNTS_USD.pro.yearly).toBe(66.5);
  });

  it('signs PassimPay checkout payloads and verifies webhook signatures strictly', () => {
    const apiKey = 'secret-passimpay-key';
    const platformId = 12345;
    const payloadJson = JSON.stringify({ platformId, orderId: 'axv_1', amount: '6.65', type: 1 });

    const sig = buildPassimPaySignature(platformId, payloadJson, apiKey);
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyPassimPayWebhookSignature(payloadJson, sig, apiKey, String(platformId))).toBe(true);

    const directWebhookBody = JSON.stringify({ order_id: 'axv_1', status: 'confirmed' });
    const directSig = crypto.createHmac('sha256', apiKey).update(directWebhookBody).digest('hex');
    expect(verifyPassimPayWebhookSignature(directWebhookBody, directSig, apiKey)).toBe(true);
    expect(verifyPassimPayWebhookSignature(directWebhookBody, '0'.repeat(64), apiKey)).toBe(false);
    expect(verifyPassimPayWebhookSignature(directWebhookBody, 'not-hex', apiKey)).toBe(false);
  });

  it('validates trusted PassimPay redirect URLs only', () => {
    expect(isTrustedPassimPayUrl('https://passimpay.io/invoice/abc')).toBe(true);
    expect(isTrustedPassimPayUrl('https://pay.passimpay.io/order/123')).toBe(true);
    expect(isTrustedPassimPayUrl('http://passimpay.io/invoice/abc')).toBe(false);
    expect(isTrustedPassimPayUrl('javascript:alert(1)')).toBe(false);
    expect(isTrustedPassimPayUrl('https://passimpay.io.evil.tld/invoice')).toBe(false);
    expect(isTrustedPassimPayUrl('https://evil.com/pay')).toBe(false);
  });

  it('enforces webhook IP allowlist when configured and blocks USD underpayment', () => {
    expect(isWebhookIpAllowed('1.2.3.4', undefined)).toBe(true);
    expect(isWebhookIpAllowed('18.192.188.29', '18.192.188.29')).toBe(true);
    expect(isWebhookIpAllowed('1.2.3.4', '18.192.188.29')).toBe(false);

    expect(isPaidAmountSufficient({ amount_usd: 6.65 }, 6.65)).toBe(true);
    expect(isPaidAmountSufficient({ amount_usd: 6.60 }, 6.65)).toBe(true); // $0.05 rounding tolerance
    expect(isPaidAmountSufficient({ amount_usd: 0.01 }, 6.65)).toBe(false);
    expect(isPaidAmountSufficient({ currency: 'USDT', amount: '1.00' }, 6.65)).toBe(false);
    expect(isPaidAmountSufficient({ currency: 'BTC', amount: '0.00008' }, 6.65)).toBe(true);
  });

  it('webhook rejects invalid signature, platform mismatch, underpayment, and duplicate paid callbacks', async () => {
    process.env.PASSIMPAY_API_KEY = 'secret-key';
    process.env.PASSIMPAY_PLATFORM_ID = '3742';
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role';

    const orderPayload = JSON.stringify({
      platform_id: 3742,
      order_id: 'axv_1234567890_abcdef1234567890',
      status: 'paid',
      amount_usd: '6.65',
    });

    // 1. Invalid signature -> 401
    {
      const { res, getStatus } = makeMockRes();
      await webhookHandler(makeMockReq('POST', orderPayload, { 'x-signature': '0'.repeat(64) }), res);
      expect(getStatus()).toBe(401);
    }

    // 2. Mismatched platform ID -> 403
    {
      const wrongPlatform = JSON.stringify({
        platform_id: 9999,
        order_id: 'axv_1234567890_abcdef1234567890',
        status: 'paid',
      });
      const sig = crypto.createHmac('sha256', 'secret-key').update(wrongPlatform).digest('hex');
      const { res, getStatus } = makeMockRes();
      await webhookHandler(makeMockReq('POST', wrongPlatform, { 'x-signature': sig }), res);
      expect(getStatus()).toBe(403);
    }

    // 3. Underpayment -> 400
    {
      const underpaid = JSON.stringify({
        platform_id: 3742,
        order_id: 'axv_1234567890_abcdef1234567890',
        status: 'paid',
        amount_usd: '0.50',
      });
      const sig = crypto.createHmac('sha256', 'secret-key').update(underpaid).digest('hex');
      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                order_id: 'axv_1234567890_abcdef1234567890',
                user_id: 'user-1',
                plan: 'pro',
                billing_interval: 'monthly',
                amount_usd: 6.65,
                status: 'pending',
              },
            ]),
            { status: 200 }
          )
        )
        .mockResolvedValueOnce(new Response(null, { status: 204 }));
      const { res, getStatus } = makeMockRes();
      await webhookHandler(makeMockReq('POST', underpaid, { 'x-signature': sig }), res);
      expect(getStatus()).toBe(400);
    }

    // 4. Duplicate callback on already-paid order -> 200 idempotent, never downgrades or extends
    {
      const lateFailed = JSON.stringify({
        platform_id: 3742,
        order_id: 'axv_1234567890_abcdef1234567890',
        status: 'failed',
      });
      const sig = crypto.createHmac('sha256', 'secret-key').update(lateFailed).digest('hex');
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              order_id: 'axv_1234567890_abcdef1234567890',
              user_id: 'user-1',
              plan: 'pro',
              billing_interval: 'monthly',
              amount_usd: 6.65,
              status: 'paid',
              paid_at: '2026-12-01T00:00:00.000Z',
            },
          ]),
          { status: 200 }
        )
      );
      const { res, getStatus, getJson } = makeMockRes();
      await webhookHandler(makeMockReq('POST', lateFailed, { 'x-signature': sig }), res);
      expect(getStatus()).toBe(200);
      expect(getJson().status).toBe('paid');
      expect(getJson().idempotent).toBe(true);
    }
  });

  it('checkout fails closed when billing DB is unconfigured and blocks untrusted payment URLs', async () => {
    process.env.PASSIMPAY_API_KEY = 'secret-key';
    process.env.PASSIMPAY_PLATFORM_ID = '3742';

    // Missing Supabase service role -> 503
    {
      const { res, getStatus } = makeMockRes();
      await checkoutHandler(
        makeMockReq('POST', { plan: 'pro', interval: 'monthly', email: 'buyer@example.com' }),
        res
      );
      expect(getStatus()).toBe(503);
    }

    // Untrusted payment URL returned from upstream -> 502
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role';
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 201 })) // pending order insert
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ result: 1, url: 'https://phishing.evil.tld/pay' }), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 })); // mark failed
    {
      const { res, getStatus } = makeMockRes();
      await checkoutHandler(
        makeMockReq('POST', {
          plan: 'pro',
          interval: 'monthly',
          amount: 0.01, // attacker tries to tamper amount
          email: 'buyer@example.com',
        }),
        res
      );
      expect(getStatus()).toBe(502);
    }
  });

  it('claim-purchase prevents replaying already-claimed orders', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role';

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'user-1',
            email: 'buyer@example.com',
            email_confirmed_at: '2026-01-01T00:00:00.000Z',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 })); // no unclaimed paid orders

    const { res, getStatus, getJson } = makeMockRes();
    await claimHandler(
      makeMockReq('POST', {}, { authorization: 'Bearer valid-jwt' }),
      res
    );
    expect(getStatus()).toBe(200);
    expect(getJson().claimed).toBe(false);
  });
});
