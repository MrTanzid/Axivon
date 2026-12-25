import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BINANCE_REST_FALLBACK_URL,
  BINANCE_REST_URL,
  BYBIT_REST_URL,
  MARKET_DATA_HTTP_URL,
} from '../src/chart/constants';
import { fetchCandlesWithMeta, fetchWatchlistQuotes } from '../src/chart/marketService';
import { getMarketSymbol } from '../src/chart/symbols';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe('multi-venue market router', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('routes oracle symbols exclusively to Hyperliquid xyz candles', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        {
          t: 1_700_000_000_000,
          o: '2000',
          h: '2010',
          l: '1990',
          c: '2005',
          v: '12.5',
          s: 'xyz:GOLD',
          i: '1d',
        },
      ])
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchCandlesWithMeta(getMarketSymbol('XAUUSD'), '1d', {
      startTimeMs: 1_700_000_000_000,
      endTimeMs: 1_700_086_400_000,
    });

    expect(result.venue).toBe('hyperliquid');
    expect(result.candles).toEqual([
      { time: 1_700_000_000, open: 2000, high: 2010, low: 1990, close: 2005, volume: 12.5 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(MARKET_DATA_HTTP_URL);
    expect(init.method).toBe('POST');
    const body = JSON.parse(String(init.body)) as {
      type: string;
      req: { coin: string; interval: string; startTime: number; endTime: number };
    };
    expect(body.type).toBe('candleSnapshot');
    expect(body.req).toMatchObject({
      coin: 'xyz:GOLD',
      interval: '1d',
      startTime: 1_700_000_000_000,
      endTime: 1_700_086_400_000,
    });
  });

  it('uses Binance first for crypto and normalizes klines', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        [1_700_000_000_000, '100', '110', '90', '105', '1000', 1_700_000_059_999, '0', 10, '0', '0', '0'],
      ])
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchCandlesWithMeta(getMarketSymbol('BTCUSD'), '1h', {
      startTimeMs: 1_690_000_000_000,
      endTimeMs: 1_700_000_000_000,
    });

    expect(result.venue).toBe('binance');
    expect(result.candles).toEqual([
      { time: 1_700_000_000, open: 100, high: 110, low: 90, close: 105, volume: 1000 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url.startsWith(`${BINANCE_REST_URL}/klines?`)).toBe(true);
    expect(url).toContain('symbol=BTCUSDT');
    expect(url).toContain('interval=1h');
  });

  it('falls back from Binance to Bybit and sorts returned bars', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith(BINANCE_REST_URL)) return jsonResponse({ message: 'down' }, 503);
      if (url.startsWith(BINANCE_REST_FALLBACK_URL)) return jsonResponse({ message: 'down' }, 503);
      if (url.startsWith(`${BYBIT_REST_URL}/kline?`)) {
        return jsonResponse({
          retCode: 0,
          retMsg: 'OK',
          result: {
            list: [
              ['1700000900000', '105', '115', '95', '112', '600', '0'],
              ['1700000000000', '100', '110', '90', '105', '500', '0'],
            ],
          },
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchCandlesWithMeta(getMarketSymbol('ETHUSD'), '15m', {
      startTimeMs: 1_690_000_000_000,
      endTimeMs: 1_700_000_000_000,
    });

    expect(result.venue).toBe('bybit');
    expect(result.candles.map((candle) => [candle.time, candle.close, candle.volume])).toEqual([
      [1_700_000_000, 105, 500],
      [1_700_000_900, 112, 600],
    ]);
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls).toHaveLength(3);
    expect(urls[0].startsWith(BINANCE_REST_URL)).toBe(true);
    expect(urls[1].startsWith(BINANCE_REST_FALLBACK_URL)).toBe(true);
    expect(urls[2].startsWith(`${BYBIT_REST_URL}/kline?`)).toBe(true);
    expect(urls[2]).toContain('category=spot');
    expect(urls[2]).toContain('symbol=ETHUSDT');
    expect(urls[2]).toContain('interval=15');
  });

  it('throws when every venue fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ message: 'offline' }, 500)));
    await expect(fetchCandlesWithMeta(getMarketSymbol('BTCUSD'), '1h')).rejects.toThrow();
  });

  it('merges Hyperliquid oracle quotes with Binance tickers', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === MARKET_DATA_HTTP_URL) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { type?: string; dex?: string };
        if (body.type === 'metaAndAssetCtxs' && body.dex === 'xyz') {
          return jsonResponse([
            { universe: [{ name: 'xyz:GOLD' }] },
            [{ midPx: '2050', prevDayPx: '2000', dayNtlVlm: '1000' }],
          ]);
        }
        if (body.type === 'metaAndAssetCtxs') {
          return jsonResponse([
            { universe: [{ name: 'BTC' }] },
            [{ midPx: '65000', prevDayPx: '64000', dayNtlVlm: '5000' }],
          ]);
        }
      }
      if (url.startsWith(`${BINANCE_REST_URL}/ticker/24hr`)) {
        return jsonResponse([
          {
            symbol: 'BTCUSDT',
            lastPrice: '65100',
            openPrice: '64000',
            priceChangePercent: '1.71875',
            quoteVolume: '123456',
          },
        ]);
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const quotes = await fetchWatchlistQuotes();
    expect(quotes['xyz:GOLD']).toMatchObject({
      coin: 'xyz:GOLD',
      price: 2050,
      prevDayPrice: 2000,
      dayVolume: 1000,
    });
    expect(quotes['xyz:GOLD'].changePct).toBeCloseTo(2.5, 8);
    // Binance ticker overwrites the Hyperliquid crypto quote for the same coin key.
    expect(quotes.BTC).toMatchObject({
      coin: 'BTC',
      price: 65100,
      prevDayPrice: 64000,
      dayVolume: 123456,
    });
    expect(quotes.BTC.changePct).toBeCloseTo(1.71875, 8);
  });
});
