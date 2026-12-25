import type { ChartTimeframe, StreamStatus } from '../types';

/** Shared exponential-backoff WebSocket lifecycle used by all live venues. */
export function openReconnectingSocket(options: {
  url: string;
  onOpen: (socket: WebSocket, send: (payload: unknown) => void) => void;
  onMessage: (data: string) => void;
  onStatus?: (status: StreamStatus) => void;
  heartbeatMs?: number;
  heartbeat?: unknown | (() => unknown);
}): () => void {
  if (typeof WebSocket === 'undefined') {
    options.onStatus?.('offline');
    return () => {};
  }

  let closed = false;
  let socket: WebSocket | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const clearTimers = () => {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const connect = () => {
    if (closed) return;
    options.onStatus?.(attempt === 0 ? 'connecting' : 'reconnecting');

    let nextSocket: WebSocket;
    try {
      nextSocket = new WebSocket(options.url);
    } catch {
      options.onStatus?.('offline');
      return;
    }
    socket = nextSocket;

    const send = (payload: unknown) => {
      if (nextSocket.readyState !== WebSocket.OPEN) return;
      try {
        nextSocket.send(typeof payload === 'string' ? payload : JSON.stringify(payload));
      } catch {
        // Ignore transient send failures; the close handler will reconnect.
      }
    };

    nextSocket.onopen = () => {
      if (closed || socket !== nextSocket) return;
      attempt = 0;
      options.onStatus?.('live');
      try {
        options.onOpen(nextSocket, send);
      } catch {
        // Ignore subscription errors and let the socket lifecycle handle it.
      }
      if (options.heartbeatMs && options.heartbeat !== undefined) {
        heartbeatTimer = setInterval(() => {
          const payload =
            typeof options.heartbeat === 'function' ? options.heartbeat() : options.heartbeat;
          send(payload);
        }, options.heartbeatMs);
      }
    };

    nextSocket.onmessage = (event) => {
      if (closed || socket !== nextSocket || typeof event.data !== 'string') return;
      try {
        options.onMessage(event.data);
      } catch {
        // Ignore malformed venue payloads.
      }
    };

    nextSocket.onerror = () => {
      try {
        nextSocket.close();
      } catch {
        // Ignore close errors.
      }
    };

    nextSocket.onclose = () => {
      clearTimers();
      if (socket === nextSocket) socket = null;
      if (closed) return;
      attempt += 1;
      options.onStatus?.(attempt > 3 ? 'offline' : 'reconnecting');
      const delay = Math.min(30_000, 1_000 * 2 ** Math.min(attempt - 1, 5)) + Math.random() * 400;
      reconnectTimer = setTimeout(connect, delay);
    };
  };

  connect();

  return () => {
    closed = true;
    clearTimers();
    if (socket) {
      const active = socket;
      socket = null;
      active.onopen = null;
      active.onmessage = null;
      active.onerror = null;
      active.onclose = null;
      try {
        active.close();
      } catch {
        // Ignore close errors.
      }
    }
  };
}

export type TimeframeMap<T> = Record<ChartTimeframe, T>;
