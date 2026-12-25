import { useEffect, useRef, useState } from 'react';
import {
  computeIndicators,
  EMPTY_INDICATOR_COMPUTATION,
  type IndicatorWorkerRequest,
  type IndicatorWorkerResponse,
} from './indicators';
import type { IndicatorComputation, IndicatorsState, OhlcCandle } from './types';

export interface IndicatorEngineState {
  output: IndicatorComputation;
  computing: boolean;
}

/**
 * Runs indicator math off the main thread.
 * Falls back to synchronous computation when Workers are unavailable (SSR/tests).
 */
export function useIndicatorEngine(
  candles: readonly OhlcCandle[],
  configs: IndicatorsState
): IndicatorEngineState {
  const workerRef = useRef<Worker | null>(null);
  const latestRequestId = useRef(0);
  const sequence = useRef(0);
  const [state, setState] = useState<IndicatorEngineState>({
    output: EMPTY_INDICATOR_COMPUTATION,
    computing: false,
  });

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./indicator.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return;
    }
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<IndicatorWorkerResponse>) => {
      const { id, output } = event.data;
      if (id !== latestRequestId.current) return;
      setState({ output, computing: false });
    };
    worker.onerror = () => {
      const fallback = computeIndicators(candlesRef.current, configsRef.current);
      setState({ output: fallback, computing: false });
    };
    return () => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const candlesRef = useRef(candles);
  const configsRef = useRef(configs);
  candlesRef.current = candles;
  configsRef.current = configs;

  useEffect(() => {
    const id = ++sequence.current;
    latestRequestId.current = id;
    const worker = workerRef.current;
    if (!worker) {
      setState({ output: computeIndicators(candles, configs), computing: false });
      return;
    }
    setState((prev) => (prev.computing ? prev : { ...prev, computing: true }));
    const request: IndicatorWorkerRequest = {
      id,
      candles: candles as OhlcCandle[],
      configs,
    };
    worker.postMessage(request);
  }, [candles, configs]);

  return state;
}
