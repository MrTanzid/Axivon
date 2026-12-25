import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createDefaultPane,
  createDefaultWorkspace,
  loadAlerts,
  loadDrawingsMap,
  loadNotes,
  loadWorkspace,
  requiredPaneCount,
  saveAlerts,
  saveDrawingsMap,
  saveNotes,
  saveWorkspace,
} from '../src/chart/storage';
import type { ChartTimeframe } from '../src/chart/types';

const KEYS = {
  workspace: 'axivon.chart.workspace.v2',
  legacy: 'axivon_chart_prefs_v1',
  drawings: 'axivon.chart.drawings.v1',
  alerts: 'axivon.chart.alerts.v1',
  notes: 'axivon.chart.notes.v1',
} as const;

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
}

describe('chart workspace storage', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('round-trips a default workspace and pane counts per layout', () => {
    const workspace = createDefaultWorkspace();
    expect(workspace.layout).toBe('1');
    expect(workspace.panes).toHaveLength(1);
    expect(requiredPaneCount('1')).toBe(1);
    expect(requiredPaneCount('2v')).toBe(2);
    expect(requiredPaneCount('2h')).toBe(2);
    expect(requiredPaneCount('4')).toBe(4);

    saveWorkspace(workspace);
    const loaded = loadWorkspace();
    expect(loaded).toEqual(workspace);
  });

  it('sanitizes corrupted workspace payloads and pads panes for the layout', () => {
    localStorage.setItem(
      KEYS.workspace,
      JSON.stringify({
        version: 99,
        layout: '4',
        panes: [
          { id: 'p1', symbolId: 'NOT_REAL', timeframe: '2h', chartType: 'moon', compareSymbolId: 'BAD' },
          { id: 'p1', symbolId: 'BTCUSD', timeframe: '1h', chartType: 'line', compareSymbolId: 'ETHUSD' },
        ],
        activePaneIndex: 99,
        settings: {
          priceScaleMode: 'weird',
          showGrid: 'yes',
          showWatermark: false,
          lastPriceLine: false,
          timezone: 'Mars/Olympus',
        },
        indicators: {
          rsi: { enabled: true, params: { period: 9999 } },
          ema20: { enabled: false, params: { period: 0 } },
        },
        favorites: ['BTCUSD', 'BAD', 42],
        drawingColor: 'not-a-color',
        watchlistOpen: 'yes',
        rightTab: 'bogus',
        magnet: 'yes',
      })
    );

    const workspace = loadWorkspace();
    expect(workspace.layout).toBe('4');
    expect(workspace.panes).toHaveLength(4);
    expect(workspace.panes[0]).toMatchObject({
      id: 'p1',
      symbolId: 'XAUUSD',
      timeframe: '15m',
      chartType: 'candles',
      compareSymbolId: null,
    });
    expect(workspace.panes[1].id).not.toBe(workspace.panes[0].id);
    expect(workspace.panes[1]).toMatchObject({
      symbolId: 'BTCUSD',
      timeframe: '1h',
      chartType: 'line',
      compareSymbolId: 'ETHUSD',
    });
    expect(workspace.panes[2]).toMatchObject({ symbolId: 'BTCUSD', timeframe: '1h', compareSymbolId: null });
    expect(workspace.panes[2].id).not.toBe(workspace.panes[1].id);
    expect(workspace.activePaneIndex).toBe(3);
    expect(workspace.settings).toEqual({
      priceScaleMode: 'normal',
      showGrid: true,
      showWatermark: false,
      lastPriceLine: false,
      timezone: 'UTC',
    });
    expect(workspace.indicators.rsi.enabled).toBe(true);
    expect(workspace.indicators.rsi.params.period).toBe(100);
    expect(workspace.indicators.ema20.enabled).toBe(false);
    expect(workspace.indicators.ema20.params.period).toBe(1);
    expect(workspace.favorites).toEqual(['BTCUSD']);
    expect(workspace.drawingColor).toBe('#2962ff');
    expect(workspace.watchlistOpen).toBe(true);
    expect(workspace.rightTab).toBe('watchlist');
    expect(workspace.magnet).toBe(false);
  });

  it('truncates panes when the stored layout needs fewer charts', () => {
    localStorage.setItem(
      KEYS.workspace,
      JSON.stringify({
        layout: 'bogus',
        panes: [
          { id: 'a', symbolId: 'BTCUSD', timeframe: '1d', chartType: 'area', compareSymbolId: null },
          { id: 'b', symbolId: 'ETHUSD', timeframe: '4h', chartType: 'line', compareSymbolId: null },
          { id: 'c', symbolId: 'SOLUSD', timeframe: '1h', chartType: 'bars', compareSymbolId: null },
        ],
        activePaneIndex: 2,
      })
    );
    const workspace = loadWorkspace();
    expect(workspace.layout).toBe('1');
    expect(workspace.panes).toHaveLength(1);
    expect(workspace.panes[0].symbolId).toBe('BTCUSD');
    expect(workspace.activePaneIndex).toBe(0);
  });

  it('migrates legacy chart preferences when no workspace exists', () => {
    localStorage.setItem(
      KEYS.legacy,
      JSON.stringify({
        symbolId: 'BTCUSD',
        timeframe: '4h',
        indicators: { volume: false, ema20: true, ema50: false, sma200: true },
        watchlistOpen: false,
      })
    );
    const workspace = loadWorkspace();
    expect(workspace.panes).toHaveLength(1);
    expect(workspace.panes[0].symbolId).toBe('BTCUSD');
    expect(workspace.panes[0].timeframe).toBe('4h');
    expect(workspace.indicators.volume.enabled).toBe(false);
    expect(workspace.indicators.ema20.enabled).toBe(true);
    expect(workspace.indicators.ema50.enabled).toBe(false);
    expect(workspace.indicators.sma200.enabled).toBe(true);
    expect(workspace.watchlistOpen).toBe(false);
  });

  it('creates and normalizes default panes', () => {
    const pane = createDefaultPane('ref:xauusd', '1h');
    expect(pane.symbolId).toBe('XAUUSD');
    expect(pane.timeframe).toBe('1h');
    expect(pane.chartType).toBe('candles');
    expect(pane.compareSymbolId).toBeNull();
    const fallback = createDefaultPane('BAD', 'bogus' as ChartTimeframe);
    expect(fallback.symbolId).toBe('XAUUSD');
    expect(fallback.timeframe).toBe('15m');
  });

  it('sanitizes persisted drawings, alerts and notes', () => {
    localStorage.setItem(
      KEYS.drawings,
      JSON.stringify({
        'XAUUSD:15m': [
          {
            id: 'd1',
            kind: 'hline',
            points: [
              { time: 1_700_000_000, price: 2000 },
              { time: 'bad', price: 1 },
            ],
            color: '#2962ff',
            createdAt: 123,
            text: 'Resistance',
          },
          { id: 'd2', kind: 'unknown', points: [{ time: 1, price: 1 }], color: '#2962ff' },
          { id: 'd3', kind: 'trendline', points: [], color: '#2962ff' },
          { id: 'd4', kind: 'text', points: [{ time: 1, price: 1 }], color: 'red' },
        ],
        'BAD:15m': [{ id: 'd5', kind: 'hline', points: [{ time: 1, price: 1 }], color: '#2962ff' }],
        'BTCUSD:1h': [
          {
            id: 'd6',
            kind: 'rect',
            points: [{ time: 10, price: 100 }, { time: 20, price: 110 }],
            color: '#f59e0b',
          },
        ],
      })
    );

    const drawings = loadDrawingsMap();
    expect(Object.keys(drawings).sort()).toEqual(['BTCUSD:1h', 'XAUUSD:15m']);
    expect(drawings['XAUUSD:15m']).toHaveLength(2);
    expect(drawings['XAUUSD:15m'][0]).toMatchObject({
      id: 'd1',
      kind: 'hline',
      color: '#2962ff',
      createdAt: 123,
      text: 'Resistance',
    });
    expect(drawings['XAUUSD:15m'][0].points).toEqual([{ time: 1_700_000_000, price: 2000 }]);
    expect(drawings['XAUUSD:15m'][1]).toMatchObject({ id: 'd4', kind: 'text', color: '#2962ff' });
    expect(drawings['BTCUSD:1h'][0].points).toHaveLength(2);

    const map = { 'BTCUSD:1h': drawings['BTCUSD:1h'] };
    saveDrawingsMap(map);
    expect(JSON.parse(localStorage.getItem(KEYS.drawings) ?? '{}')).toEqual(map);

    localStorage.setItem(
      KEYS.alerts,
      JSON.stringify([
        { id: 'a1', symbolId: 'REF:XAUUSD', price: 2050, direction: 'above', note: 'Breakout', createdAt: 10, triggeredAt: 20 },
        { id: 'a2', symbolId: 'BTCUSD', price: 0, direction: 'above' },
        { id: 'a3', symbolId: 'BTCUSD', price: 60000, direction: 'sideways' },
        { id: 'a4', symbolId: 'ETHUSD', price: 3000, direction: 'below', note: 7, createdAt: 'x', triggeredAt: 'x' },
        'nope',
      ])
    );
    const alerts = loadAlerts();
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toMatchObject({
      id: 'a1',
      symbolId: 'XAUUSD',
      price: 2050,
      direction: 'above',
      note: 'Breakout',
      triggeredAt: 20,
    });
    expect(alerts[1]).toMatchObject({ id: 'a4', symbolId: 'ETHUSD', note: '', triggeredAt: null });
    expect(typeof alerts[1].createdAt).toBe('number');
    saveAlerts(alerts);
    expect(JSON.parse(localStorage.getItem(KEYS.alerts) ?? '[]')).toEqual(alerts);

    localStorage.setItem(
      KEYS.notes,
      JSON.stringify({ XAUUSD: 'Watch 2000', BTCUSD: 123, UNKNOWN: 'drop me' })
    );
    const notes = loadNotes();
    expect(notes).toEqual({ XAUUSD: 'Watch 2000' });
    saveNotes(notes);
    expect(JSON.parse(localStorage.getItem(KEYS.notes) ?? '{}')).toEqual(notes);
  });
});
