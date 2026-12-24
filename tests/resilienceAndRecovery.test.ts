import { describe, expect, it } from 'vitest';
import { emptyDatabase, loadDatabase, saveDatabase } from '../src/data/storage';

describe('storage error recovery and resilience', () => {
  it('recovers cleanly to an empty database when persisted JSON is corrupted', () => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: () => '{corrupted-json',
          setItem: () => undefined,
          removeItem: () => undefined,
        },
      },
      configurable: true,
    });

    const db = loadDatabase();
    expect(db.version).toBe(1);
    expect(db.trades).toEqual([]);
    expect(db.accounts).toEqual([]);
  });

  it('turns storage quota errors into a clear user-facing recovery message', () => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: () => null,
          setItem: () => {
            throw new DOMException('Quota exceeded', 'QuotaExceededError');
          },
          removeItem: () => undefined,
        },
      },
      configurable: true,
    });

    expect(() => saveDatabase(emptyDatabase())).toThrow(
      /Browser storage is full\. Export a JSON backup in Settings/
    );
  });
});
