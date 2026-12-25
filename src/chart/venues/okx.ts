import { OKX_REST_URL, OKX_WS_URL } from '../constants';
import { createCandle } from '../candles';
import type { ChartTimeframe, MarketSymbol, OhlcCandle, StreamStatus } from '../types';
import { openReconnectingSocket, type TimeframeMap } from './shared';
import type { CandleRequest, VenueAdapter } from './types';

const OKX_BAR: TimeframeMap<string> = {
  '1m': '1m',
  '5m': '5m',
  '15m': '15m',
  '1h': '1H',
  '4h': '4H',
  '1d': '1D',
};

function rowToCandle(row: unknown): OhlcCandle | null {
  if (!Array.isArray(row) || row.length < 6) return null;
  return createCandle({
    timeMs: Number(row[0]),
    open: Number(row[1]),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    volume: Number(row[5]),
  });
}

async function fetchCandles(request: CandleRequest): Promise<OhlcCandle[]> {
  const instId = request.symbol.venues.okx;
  if (!instId) return [];
  const params = new URLSearchParams({
    instId,
    bar: OKX_BAR[request.timeframe],
    after: String(Math.max(0, Math.ceil(request.endTimeMs))),
    before: String(Math.max(0, Math.floor(request.startTimeMs))),
    limit: '300',
  });
  const res = await fetch(`${OKX_REST_URL}/history-candles?${params.toString()}`, {
    signal: request.signal,
  });
  if (!res.ok) throw new Error(`OKX request failed (${res.status})`);
  const payload = (await res.json()) as { code?: string; msg?: string; data?: unknown[] };
  if (payload.code !== '0') throw new Error(`OKX error: ${payload.msg ?? payload.code}`);
  if (!Array.isArray(payload.data)) throw new Error('Unexpected OKX candle response.');

  const byTime = new Map<number, OhlcCandle>();
  for (const row of payload.data) {
    const candle = rowToCandle(row);
    if (candle) byTime.set(candle.time, candle);
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time);
}

function subscribe(
  symbol: MarketSymbol,
  timeframe: ChartTimeframe,
  onCandle: (candle: OhlcCandle) => void,
  onStatus?: (status: StreamStatus) => void
): () => void {
  const instId = symbol.venues.okx;
  if (!instId) {
    onStatus?.('offline');
    return () => {};
  }
  const channel = `candle${OKX_BAR[timeframe]}`;

  return openReconnectingSocket({
    url: OKX_WS_URL,
    heartbeatMs: 25_000,
    heartbeat: 'ping',
    onStatus,
    onOpen: (_socket, send) => send({ op: 'subscribe', args: [{ channel, instId }] }),
    onMessage: (data) => {
      if (data === 'pong') return;
      const msg = JSON.parse(data) as {
        arg?: { channel?: string; instId?: string };
        data?: unknown[];
      };
      if (msg.arg?.channel !== channel || !Array.isArray(msg.data)) return;
      for (const row of msg.data) {
        const candle = rowToCandle(row);
        if (candle) onCandle(candle);
      }
    },
  });
}

export const okxAdapter: VenueAdapter = {
  id: 'okx',
  label: 'OKX',
  supports: (symbol) => Boolean(symbol.venues.okx),
  fetchCandles,
  subscribe,
};
