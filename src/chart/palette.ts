export interface ChartPalette {
  background: string;
  text: string;
  textStrong: string;
  textMuted: string;
  grid: string;
  border: string;
  crosshair: string;
  crosshairLabel: string;
  up: string;
  down: string;
  volUp: string;
  volDown: string;
  volUpStrong: string;
  volDownStrong: string;
  line: string;
  areaLine: string;
  areaTop: string;
  areaBottom: string;
  ema20: string;
  ema50: string;
  sma200: string;
  bbLine: string;
  bbMid: string;
  vwap: string;
  rsi: string;
  macd: string;
  macdSignal: string;
  atr: string;
  stochK: string;
  stochD: string;
  guide: string;
  compare: string;
  alertAbove: string;
  alertBelow: string;
  watermark: string;
  drawingLabelBg: string;
  drawingLabelText: string;
}

const DARK: ChartPalette = {
  background: '#08080b',
  text: '#a1a1aa',
  textStrong: '#f4f4f5',
  textMuted: '#71717a',
  grid: 'rgba(255, 255, 255, 0.055)',
  border: 'rgba(255, 255, 255, 0.09)',
  crosshair: 'rgba(212, 212, 216, 0.35)',
  crosshairLabel: '#18181b',
  up: '#10b981',
  down: '#f43f5e',
  volUp: 'rgba(16, 185, 129, 0.24)',
  volDown: 'rgba(244, 63, 94, 0.24)',
  volUpStrong: 'rgba(16, 185, 129, 0.68)',
  volDownStrong: 'rgba(244, 63, 94, 0.68)',
  line: '#38bdf8',
  areaLine: '#34d399',
  areaTop: 'rgba(52, 211, 153, 0.28)',
  areaBottom: 'rgba(52, 211, 153, 0.02)',
  ema20: '#34d399',
  ema50: '#fbbf24',
  sma200: '#60a5fa',
  bbLine: 'rgba(148, 163, 184, 0.55)',
  bbMid: 'rgba(148, 163, 184, 0.35)',
  vwap: '#c084fc',
  rsi: '#a78bfa',
  macd: '#38bdf8',
  macdSignal: '#fbbf24',
  atr: '#f472b6',
  stochK: '#38bdf8',
  stochD: '#fbbf24',
  guide: 'rgba(148, 163, 184, 0.28)',
  compare: '#f59e0b',
  alertAbove: '#34d399',
  alertBelow: '#f43f5e',
  watermark: 'rgba(255, 255, 255, 0.035)',
  drawingLabelBg: 'rgba(9, 9, 12, 0.88)',
  drawingLabelText: '#f4f4f5',
};

const LIGHT: ChartPalette = {
  background: '#fcfcfd',
  text: '#52525b',
  textStrong: '#18181b',
  textMuted: '#71717a',
  grid: 'rgba(0, 0, 0, 0.06)',
  border: 'rgba(0, 0, 0, 0.1)',
  crosshair: 'rgba(63, 63, 70, 0.45)',
  crosshairLabel: '#18181b',
  up: '#0f8a5f',
  down: '#c93b46',
  volUp: 'rgba(15, 138, 95, 0.28)',
  volDown: 'rgba(201, 59, 70, 0.28)',
  volUpStrong: 'rgba(15, 138, 95, 0.65)',
  volDownStrong: 'rgba(201, 59, 70, 0.65)',
  line: '#0284c7',
  areaLine: '#0f8a5f',
  areaTop: 'rgba(15, 138, 95, 0.25)',
  areaBottom: 'rgba(15, 138, 95, 0.02)',
  ema20: '#059669',
  ema50: '#d97706',
  sma200: '#2563eb',
  bbLine: 'rgba(100, 116, 139, 0.65)',
  bbMid: 'rgba(100, 116, 139, 0.4)',
  vwap: '#7c3aed',
  rsi: '#7c3aed',
  macd: '#0284c7',
  macdSignal: '#d97706',
  atr: '#db2777',
  stochK: '#0284c7',
  stochD: '#d97706',
  guide: 'rgba(100, 116, 139, 0.3)',
  compare: '#d97706',
  alertAbove: '#0f8a5f',
  alertBelow: '#c93b46',
  watermark: 'rgba(9, 9, 12, 0.035)',
  drawingLabelBg: 'rgba(255, 255, 255, 0.92)',
  drawingLabelText: '#18181b',
};

export function getThemePalette(theme: 'dark' | 'light'): ChartPalette {
  return theme === 'light' ? LIGHT : DARK;
}

export function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : normalized;
  const value = Number.parseInt(full, 16);
  if (!Number.isFinite(value) || full.length !== 6) return hex;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
