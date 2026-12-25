import { BYBIT_REST_URL, BYBIT_WS_URL } from '../constants';
import { createCandle } from '../candles';
import type { ChartTimeframe, MarketSymbol, OhlcCandle, StreamStatus } from '../types';
import { openReconnectingSocket, type TimeframeMap } from './shared';
import type { CandleRequest, VenueAdapter } from './types';

const BYBIT_INTERVAL: TimeframeMap<string> = {
  '1m': '1',
  '5m': '5',
  '15m': '15',
  '1h': '60',
  '4h': '240',
  '1d': 'D',
};

async function fetchCandles(request: CandleRequest): Promise<OhlcCandle[]> {
  const venueSymbol = request.symbol.venues.bybit;
  if (!venueSymbol) return [];
  const params = new URLSearchParams({
    category: 'spot',
    symbol: venueSymbol,
    interval: BYBIT_INTERVAL[request.timeframe],
    start: String(Math.max(0, Math.floor(request.startTimeMs))),
    end: String(Math.max(0, Math.floor(request.endTimeMs))),
    limit: '1000',
  });
  const res = await fetch(`${BYBIT_REST_URL}/kline?${params.toString()}`, { signal: request.signal });
  if (!res.ok) throw new Error(`Bybit request failed (${res.status})`);
  const payload = (await res.json()) as {
    retCode?: number;
    retMsg?: string;
    result?: { list?: Array<Array<string | number>> };
  };
  if (payload.retCode !== 0) throw new Error(`Bybit error: ${payload.retMsg ?? payload.retCode}`);
  const rows = payload.result?.list;
  if (!Array.isArray(rows)) throw new Error('Unexpected Bybit candle response.');

  const byTime = new Map<number, OhlcCandle>();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const candle = createCandle({
      timeMs: Number(row[0]),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    });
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
  const venueSymbol = symbol.venues.bybit;
  if (!venueSymbol) {
    onStatus?.('offline');
    return () => {};
  }
  const interval = BYBIT_INTERVAL[timeframe];
  const topic = `kline.${interval}.${venueSymbol}`;

  return openReconnectingSocket({
    url: BYBIT_WS_URL,
    heartbeatMs: 20_000,
    heartbeat: { op: 'ping' },
    onStatus,
    onOpen: (_socket, send) => send({ op: 'subscribe', args: [topic] }),
    onMessage: (data) => {
      const msg = JSON.parse(data) as {
        topic?: string;
        data?: Array<{
          start?: number;
          open?: string;
          high?: string;
          low?: string;
          close?: string;
          volume?: string;
        }>;
      };
      if (msg.topic !== topic || !Array.isArray(msg.data)) return;
      for (const row of msg.data) {
        const candle = createCandle({
          timeMs: Number(row.start),
          open: Number(row.open),
          high: Number(row.high),
          low: Number(row.low),
          close: Number(row.close),
          volume: Number(row.volume),
        });
        if (candle) onCandle(candle);
      }
    },
  });
}

export const bybitAdapter: VenueAdapter = {
  id: 'bybit',
  label: 'Bybit',
  supports: (symbol) => Boolean(symbol.venues.bybit),
  fetchCandles,
  subscribe,
};
