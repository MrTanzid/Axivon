import type { ChartTimeframe, MarketSymbol, OhlcCandle, StreamStatus } from '../types';
import type { VenueId } from '../types';

export interface CandleRequest {
  symbol: MarketSymbol;
  timeframe: ChartTimeframe;
  startTimeMs: number;
  endTimeMs: number;
  signal?: AbortSignal;
}

export type CandleHandler = (candle: OhlcCandle) => void;

export interface VenueAdapter {
  id: VenueId;
  label: string;
  supports: (symbol: MarketSymbol, timeframe: ChartTimeframe) => boolean;
  fetchCandles: (request: CandleRequest) => Promise<OhlcCandle[]>;
  subscribe?: (
    symbol: MarketSymbol,
    timeframe: ChartTimeframe,
    onCandle: CandleHandler,
    onStatus?: (status: StreamStatus) => void
  ) => () => void;
}
