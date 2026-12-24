import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/subscribe-marketing';
import {
  resetRateLimitsForTests,
  type NodeLikeRequest,
  type NodeLikeResponse,
} from '../api/_lib/security';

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

describe('api/subscribe-marketing (Systeme.io)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetRateLimitsForTests();
    delete process.env.SYSTEME_IO_API_KEY;
    delete process.env.SYSTEME_IO_TAG_ID;
    delete process.env.SYSTEME_IO_NEWSLETTER_TAG_ID;
    delete process.env.SYSTEME_IO_SIGNUP_TAG_ID;
  });

  it('handles OPTIONS preflight and rejects non-POST methods', async () => {
    const opt = makeMockRes();
    await handler(makeMockReq('OPTIONS', ''), opt.res);
    expect(opt.getStatus()).toBe(204);

    const get = makeMockRes();
    await handler(makeMockReq('GET', ''), get.res);
    expect(get.getStatus()).toBe(405);
  });

  it('silently accepts honeypot submissions without calling upstream', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const mock = makeMockRes();
    await handler(
      makeMockReq('POST', {
        email: 'bot@example.com',
        source: 'newsletter',
        consent: true,
        website: 'https://spam.example',
      }),
      mock.res
    );
    expect(mock.getStatus()).toBe(200);
    expect(mock.getJson()).toEqual({ ok: true });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('validates email, source, and explicit consent', async () => {
    process.env.SYSTEME_IO_API_KEY = 'test-key';

    const badEmail = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'not-an-email', source: 'newsletter', consent: true }),
      badEmail.res
    );
    expect(badEmail.getStatus()).toBe(400);

    const badSource = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'user@axivon.cfd', source: 'other', consent: true }),
      badSource.res
    );
    expect(badSource.getStatus()).toBe(400);

    const noConsent = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'user@axivon.cfd', source: 'signup', consent: false }),
      noConsent.res
    );
    expect(noConsent.getStatus()).toBe(400);
  });

  it('returns 503 when SYSTEME_IO_API_KEY is not configured', async () => {
    const mock = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'user@axivon.cfd', source: 'newsletter', consent: true }),
      mock.res
    );
    expect(mock.getStatus()).toBe(503);
  });

  it('creates a contact and assigns the configured tag using X-API-Key', async () => {
    process.env.SYSTEME_IO_API_KEY = 'sys-test-key';
    process.env.SYSTEME_IO_TAG_ID = '2372613';

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 42, email: 'trader@axivon.cfd', tags: [] }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const mock = makeMockRes();
    await handler(
      makeMockReq('POST', {
        email: '  Trader@Axivon.CFD ',
        source: 'newsletter',
        consent: true,
      }),
      mock.res
    );

    expect(mock.getStatus()).toBe(200);
    expect(mock.getJson()).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const [createUrl, createInit] = fetchSpy.mock.calls[0];
    expect(createUrl).toBe('https://api.systeme.io/api/contacts');
    expect((createInit?.headers as Record<string, string>)['X-API-Key']).toBe('sys-test-key');
    expect(JSON.parse(String(createInit?.body))).toEqual({
      email: 'trader@axivon.cfd',
      locale: 'en',
    });

    const [tagUrl, tagInit] = fetchSpy.mock.calls[1];
    expect(tagUrl).toBe('https://api.systeme.io/api/contacts/42/tags');
    expect(JSON.parse(String(tagInit?.body))).toEqual({ tagId: 2372613 });
  });

  it('looks up existing contact on 422 duplicate and respects unsubscribed state', async () => {
    process.env.SYSTEME_IO_API_KEY = 'sys-test-key';
    process.env.SYSTEME_IO_TAG_ID = '2372613';

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'email already exists' }), {
          status: 422,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: 77, email: 'unsub@axivon.cfd', unsubscribed: true, tags: [] }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const mock = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'unsub@axivon.cfd', source: 'signup', consent: true }),
      mock.res
    );

    expect(mock.getStatus()).toBe(200);
    expect(mock.getJson()).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('assigns tag to existing subscribed contact on 422 duplicate', async () => {
    process.env.SYSTEME_IO_API_KEY = 'sys-test-key';
    process.env.SYSTEME_IO_TAG_ID = '2372613';

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'email already exists' }), { status: 422 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [{ id: 88, email: 'existing@axivon.cfd', unsubscribed: false, tags: [] }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const mock = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'existing@axivon.cfd', source: 'signup', consent: true }),
      mock.res
    );

    expect(mock.getStatus()).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(fetchSpy.mock.calls[2][0]).toBe('https://api.systeme.io/api/contacts/88/tags');
  });

  it('returns 400 when Systeme.io rejects email domain lacking MX/A record', async () => {
    process.env.SYSTEME_IO_API_KEY = 'sys-test-key';

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            detail:
              'email: This email address is invalid and can’t receive emails because its domain lacks a valid MX or A DNS record',
          }),
          { status: 422 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [] }), { status: 200 }));

    const mock = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'test@invalid-domain.invalid', source: 'newsletter', consent: true }),
      mock.res
    );

    expect(mock.getStatus()).toBe(400);
  });

  it('rate limits repeated requests for the same email', async () => {
    process.env.SYSTEME_IO_API_KEY = 'sys-test-key';
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(JSON.stringify({ id: 1, email: 'rate@axivon.cfd', tags: [] }), {
          status: 201,
        })
    );

    for (let i = 0; i < 3; i++) {
      const okRes = makeMockRes();
      await handler(
        makeMockReq('POST', { email: 'rate@axivon.cfd', source: 'newsletter', consent: true }),
        okRes.res
      );
      expect(okRes.getStatus()).toBe(200);
    }

    const blocked = makeMockRes();
    await handler(
      makeMockReq('POST', { email: 'rate@axivon.cfd', source: 'newsletter', consent: true }),
      blocked.res
    );
    expect(blocked.getStatus()).toBe(429);
  });
});
