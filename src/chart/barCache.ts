import type { ChartTimeframe, OhlcCandle, VenueId } from './types';

const DB_NAME = 'axivon-chart-cache';
const STORE_NAME = 'bars';
const DB_VERSION = 1;
const MAX_CACHE_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface CachedBars {
  key: string;
  symbolId: string;
  timeframe: ChartTimeframe;
  venue: VenueId;
  candles: OhlcCandle[];
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function cacheKey(symbolId: string, timeframe: ChartTimeframe): string {
  return `${symbolId}:${timeframe}`;
}

export async function readCachedBars(
  symbolId: string,
  timeframe: ChartTimeframe
): Promise<CachedBars | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(cacheKey(symbolId, timeframe));
      request.onsuccess = () => {
        const value = request.result as CachedBars | undefined;
        if (!value || !Array.isArray(value.candles) || value.candles.length === 0) {
          resolve(null);
          return;
        }
        if (!Number.isFinite(value.savedAt) || Date.now() - value.savedAt > MAX_CACHE_AGE_MS) {
          resolve(null);
          return;
        }
        resolve(value);
      };
      request.onerror = () => resolve(null);
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeCachedBars(
  symbolId: string,
  timeframe: ChartTimeframe,
  venue: VenueId,
  candles: readonly OhlcCandle[]
): Promise<void> {
  const db = await openDatabase();
  if (!db || candles.length === 0) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const record: CachedBars = {
        key: cacheKey(symbolId, timeframe),
        symbolId,
        timeframe,
        venue,
        candles: [...candles],
        savedAt: Date.now(),
      };
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}
