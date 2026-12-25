import type {
  ISeriesPrimitive,
  ISeriesPrimitiveAxisView,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';

export const CANDLE_TIMER_FONT_SIZE = 12;
export const DEFAULT_CHART_FONT_FAMILY =
  'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

// Lightweight Charts measures label widths with digits 2-9 normalized to 0
// (TextWidthCache). Mirroring that keeps our padding pixel-identical to the
// price label's badge width.
const LWC_MEASURE_REPLACEMENT = /[2-9]/g;
export function lwcMeasureText(text: string): string {
  return text.replace(LWC_MEASURE_REPLACEMENT, '0');
}

// Invisible space characters, widest first, used to fill the timer badge to the
// exact width of the price label without ever exceeding it.
const PADDING_SPACES = [' ', '\u2009', '\u200A'] as const;

/**
 * Pads `text` with trailing invisible spaces until `measure(text)` reaches the
 * width of `targetText` without going over it. `measure` must use the same
 * width metric as the renderer (see `lwcMeasureText`).
 */
export function padTextToWidth(
  text: string,
  targetText: string,
  measure: (value: string) => number
): string {
  if (!text || !targetText) return text;
  const targetWidth = measure(targetText);
  if (!(targetWidth > 0) || measure(text) >= targetWidth) return text;
  let padded = text;
  for (const space of PADDING_SPACES) {
    const step = measure(space);
    if (!(step > 0)) continue;
    // Bound the loop so a degenerate measure callback can never spin forever.
    for (let i = 0; i < 32 && measure(padded + space) <= targetWidth; i += 1) {
      padded += space;
    }
  }
  return padded;
}

// lightweight-charts price label metrics (for layout.fontSize = 12):
// - regular last-value label height: fontSize + 2 * (2.5 / 12 * fontSize) = 17px
// - primitive axis label height: regular + 2 * (2 / 12 * fontSize) = 21px
const PRICE_LABEL_HEIGHT_PER_FONT = 17 / 12;
const TIMER_LABEL_HEIGHT_PER_FONT = 21 / 12;

/** Vertical offset from the price label centre to the timer label centre (19px at 12px font). */
export function candleTimerStackOffset(fontSize: number = CANDLE_TIMER_FONT_SIZE): number {
  return ((PRICE_LABEL_HEIGHT_PER_FONT + TIMER_LABEL_HEIGHT_PER_FONT) / 2) * fontSize;
}

export function candleTimerLabelHeight(fontSize: number = CANDLE_TIMER_FONT_SIZE): number {
  return TIMER_LABEL_HEIGHT_PER_FONT * fontSize;
}

export function candlePriceLabelHeight(fontSize: number = CANDLE_TIMER_FONT_SIZE): number {
  return PRICE_LABEL_HEIGHT_PER_FONT * fontSize;
}

/** Matches lightweight-charts' contrast heuristic so the timer badge text matches price-axis labels. */
export function contrastTextColor(background: string): 'black' | 'white' {
  let hex = background.trim();
  if (!hex.startsWith('#')) return 'white';
  hex = hex.slice(1);
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((ch) => ch + ch)
      .join('');
  } else if (hex.length === 8) {
    hex = hex.slice(0, 6);
  }
  if (hex.length !== 6) return 'white';
  const value = Number.parseInt(hex, 16);
  if (!Number.isFinite(value)) return 'white';
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  const grayscale = 0.199 * red + 0.687 * green + 0.114 * blue;
  return grayscale > 160 ? 'black' : 'white';
}

/**
 * Places the countdown label directly beneath the last-price label, keeping it inside
 * the price axis. Near the bottom edge it flips above the price label instead.
 */
export function clampCandleTimerCoordinate(
  priceY: number,
  paneHeight: number,
  fontSize: number = CANDLE_TIMER_FONT_SIZE
): number {
  const timerHalf = candleTimerLabelHeight(fontSize) / 2;
  if (!(paneHeight > 0)) return timerHalf;
  if (paneHeight <= timerHalf * 2) return paneHeight / 2;

  const priceHalf = candlePriceLabelHeight(fontSize) / 2;
  const offset = candleTimerStackOffset(fontSize);
  const minPriceY = Math.min(priceHalf, paneHeight - priceHalf);
  const clampedPriceY = Math.min(Math.max(priceY, minPriceY), Math.max(minPriceY, paneHeight - priceHalf));

  let center = clampedPriceY + offset;
  if (center + timerHalf > paneHeight) center = clampedPriceY - offset;
  return Math.min(Math.max(center, timerHalf), paneHeight - timerHalf);
}

export interface CandleTimerPrimitiveOptions {
  getPrice: () => number | null;
  getBackgroundColor: () => string;
  /**
   * Text of the live price-axis label the timer sits under. The timer badge is
   * padded to the same width so the two labels form one aligned column.
   */
  getPriceLabelText?: () => string;
  fontFamily?: string;
  fontSize?: number;
  /** Overrides label width measurement (receives LWC-normalized text). */
  measureText?: (normalizedText: string) => number;
  initialText?: string;
  initialEnabled?: boolean;
}

type AttachedParams = SeriesAttachedParameter<Time, SeriesType>;

function createCanvasMeasure(
  fontSize: number,
  fontFamily: string
): ((normalizedText: string) => number) | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.font = `${fontSize}px ${fontFamily}`;
    ctx.textBaseline = 'middle';
    return (normalizedText: string) => ctx.measureText(normalizedText).width;
  } catch {
    return null;
  }
}

/**
 * Draws the candle-close countdown as a native price-axis label (the same renderer
 * lightweight-charts uses for last-value / price-line labels). Updates are pulled by
 * the chart's own canvas renderer, so ticking never re-renders React.
 */
export class CandleTimerPrimitive implements ISeriesPrimitive<Time> {
  private readonly getPrice: () => number | null;
  private readonly getBackgroundColor: () => string;
  private readonly getPriceLabelText: (() => string) | undefined;
  private readonly fontFamily: string;
  private readonly fontSize: number;
  private readonly customMeasure: ((normalizedText: string) => number) | undefined;
  private canvasMeasure: ((normalizedText: string) => number) | null = null;
  private canvasMeasureReady = false;
  private displayCache = { raw: '', compact: '', reference: '', value: '' };
  private readonly axisViews: readonly ISeriesPrimitiveAxisView[];
  private attachedParams: AttachedParams | null = null;
  private text: string;
  private compactText: string | undefined;
  private enabled: boolean;

  constructor(options: CandleTimerPrimitiveOptions) {
    this.getPrice = options.getPrice;
    this.getBackgroundColor = options.getBackgroundColor;
    this.getPriceLabelText = options.getPriceLabelText;
    this.fontSize = options.fontSize ?? CANDLE_TIMER_FONT_SIZE;
    this.fontFamily = options.fontFamily ?? DEFAULT_CHART_FONT_FAMILY;
    this.customMeasure = options.measureText;
    this.text = options.initialText ?? '';
    this.compactText = undefined;
    this.enabled = options.initialEnabled ?? false;

    const axisView: ISeriesPrimitiveAxisView = {
      // A large negative coordinate keeps non-fixed auto-placement from reserving
      // space for us; the label is rendered at the fixed coordinate below.
      coordinate: () => -1_000_000,
      fixedCoordinate: () => this.computeCoordinate() ?? undefined,
      text: () => this.displayText(),
      textColor: () => contrastTextColor(this.getBackgroundColor()),
      backColor: () => this.getBackgroundColor(),
      visible: () => this.computeCoordinate() !== null,
      tickVisible: () => false,
    };
    this.axisViews = [axisView];
  }

  private measureWidth(text: string): number {
    const normalized = lwcMeasureText(text);
    if (this.customMeasure) return this.customMeasure(normalized);
    if (!this.canvasMeasureReady) {
      this.canvasMeasure = createCanvasMeasure(this.fontSize, this.fontFamily);
      this.canvasMeasureReady = true;
    }
    return this.canvasMeasure ? this.canvasMeasure(normalized) : 0;
  }

  private resolveDisplayText(
    raw: string,
    compact: string | undefined,
    reference: string
  ): string {
    if (!raw || !reference) return raw;
    const measure = (input: string) => this.measureWidth(input);
    const target = measure(reference);
    if (!(target > 0)) return raw;
    // Drop seconds only when the full countdown would make the badge wider than
    // the price label's badge (e.g. HH:MM:SS on a short 5-6 character price axis).
    const source =
      compact && Math.ceil(measure(raw)) > Math.ceil(target) ? compact : raw;
    return padTextToWidth(source, reference, measure);
  }

  private displayText(): string {
    const reference = this.getPriceLabelText?.() ?? '';
    const compact = this.compactText ?? '';
    if (
      this.displayCache.raw === this.text &&
      this.displayCache.compact === compact &&
      this.displayCache.reference === reference
    ) {
      return this.displayCache.value;
    }
    const value = this.resolveDisplayText(this.text, this.compactText, reference);
    this.displayCache = { raw: this.text, compact, reference, value };
    return value;
  }

  /** Text currently drawn on the badge (without trailing width padding). */
  visibleText(): string {
    return this.displayText().trimEnd();
  }

  attached(params: AttachedParams): void {
    this.attachedParams = params;
  }

  detached(): void {
    this.attachedParams = null;
  }

  priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
    return this.axisViews;
  }

  setText(text: string, compactText?: string): void {
    if (this.text === text && this.compactText === compactText) return;
    const before = this.displayText();
    this.text = text;
    this.compactText = compactText;
    const after = this.displayText();
    if (after !== before) this.requestUpdate();
  }

  setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    this.requestUpdate();
  }

  private computeCoordinate(): number | null {
    if (!this.enabled || this.text.length === 0) return null;
    const params = this.attachedParams;
    if (!params) return null;
    const price = this.getPrice();
    if (price === null || !Number.isFinite(price)) return null;
    const y = params.series.priceToCoordinate(price);
    if (y === null || !Number.isFinite(y)) return null;
    const paneHeight = params.chart.paneSize(0).height;
    if (!(paneHeight > 0)) return null;

    // Hide alongside the last-value label when the live price is far off-screen.
    const priceHalf = candlePriceLabelHeight(this.fontSize) / 2;
    if (y < -priceHalf || y > paneHeight + priceHalf) return null;
    return clampCandleTimerCoordinate(y, paneHeight, this.fontSize);
  }

  private requestUpdate(): void {
    this.attachedParams?.requestUpdate();
  }
}
