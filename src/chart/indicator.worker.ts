import {
  computeIndicators,
  type IndicatorWorkerRequest,
  type IndicatorWorkerResponse,
} from './indicators';

interface WorkerScope {
  onmessage: ((event: MessageEvent<IndicatorWorkerRequest>) => void) | null;
  postMessage: (message: IndicatorWorkerResponse) => void;
}

const scope = self as unknown as WorkerScope;

scope.onmessage = (event) => {
  const { id, candles, configs } = event.data;
  const output = computeIndicators(candles, configs);
  scope.postMessage({ id, output });
};
