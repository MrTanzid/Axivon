import type { MarketSymbol, VenueId } from '../types';
import { VENUE_LABELS } from '../symbols';
import { binanceAdapter } from './binance';
import { bybitAdapter } from './bybit';
import { coinbaseAdapter } from './coinbase';
import { hyperliquidAdapter } from './hyperliquid';
import { krakenAdapter } from './kraken';
import { okxAdapter } from './okx';
import type { VenueAdapter } from './types';

export const VENUE_ADAPTERS: Record<VenueId, VenueAdapter> = {
  hyperliquid: hyperliquidAdapter,
  binance: binanceAdapter,
  bybit: bybitAdapter,
  okx: okxAdapter,
  coinbase: coinbaseAdapter,
  kraken: krakenAdapter,
};

export { VENUE_LABELS };
export type { CandleRequest, VenueAdapter } from './types';

/** Venues for a symbol in preferred fallback order (REF symbols only use Hyperliquid). */
export function getVenueOrder(symbol: MarketSymbol): VenueId[] {
  if (symbol.priceSource === 'oracle') {
    return symbol.venues.hyperliquid ? ['hyperliquid'] : [];
  }
  const order: VenueId[] = ['binance', 'bybit', 'okx', 'coinbase', 'kraken', 'hyperliquid'];
  return order.filter((venue) => Boolean(symbol.venues[venue]));
}

/** Venues capable of pushing live candles, with the seeded venue preferred. */
export function getLiveVenueOrder(symbol: MarketSymbol, preferred?: VenueId | null): VenueId[] {
  const base = getVenueOrder(symbol);
  const ordered = preferred ? [preferred, ...base.filter((v) => v !== preferred)] : base;
  return ordered.filter((venue) => Boolean(VENUE_ADAPTERS[venue].subscribe));
}
