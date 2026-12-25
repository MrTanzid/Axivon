import { describe, expect, it, vi } from 'vitest';
import {
  CandleTimerPrimitive,
  candlePriceLabelHeight,
  candleTimerLabelHeight,
  candleTimerStackOffset,
  clampCandleTimerCoordinate,
  contrastTextColor,
  lwcMeasureText,
  padTextToWidth,
} from '../src/chart/candleTimerPrimitive';

function fakeMeasure(text: string): number {
  return Array.from(text).reduce((sum, ch) => {
    if (ch === ' ') return sum + 4;
    if (ch === '\u2009') return sum + 2;
    if (ch === '\u200A') return sum + 1;
    return sum + 7;
  }, 0);
}

function attachPrimitive(
  primitive: CandleTimerPrimitive,
  options: { priceY?: number | null; height?: number } = {}
) {
  const priceToCoordinate = vi.fn(() => options.priceY === undefined ? 300 : options.priceY);
  const requestUpdate = vi.fn();
  primitive.attached({
    chart: { paneSize: () => ({ width: 800, height: options.height ?? 600 }) },
    series: { priceToCoordinate },
    requestUpdate,
    horzScaleBehavior: {},
  } as never);
  return { priceToCoordinate, requestUpdate };
}

describe('candle timer price-axis label', () => {
  it('matches lightweight-charts price label metrics at 12px font', () => {
    expect(candlePriceLabelHeight(12)).toBe(17);
    expect(candleTimerLabelHeight(12)).toBe(21);
    expect(candleTimerStackOffset(12)).toBe(19);
  });

  it('picks the same black/white contrast text color as chart price labels', () => {
    expect(contrastTextColor('#10b981')).toBe('white');
    expect(contrastTextColor('#f43f5e')).toBe('white');
    expect(contrastTextColor('#0f8a5f')).toBe('white');
    expect(contrastTextColor('#c93b46')).toBe('white');
    expect(contrastTextColor('#38bdf8')).toBe('black');
    expect(contrastTextColor('#34d399')).toBe('black');
    expect(contrastTextColor('#fff')).toBe('black');
    expect(contrastTextColor('rgba(0,0,0,1)')).toBe('white');
  });

  it('stacks beneath the price label and flips above it near the bottom edge', () => {
    expect(clampCandleTimerCoordinate(300, 600, 12)).toBe(319);
    expect(clampCandleTimerCoordinate(2, 600, 12)).toBe(27.5);
    // Price label clamps to 583..600; timer flips above and touches at 562..583.
    expect(clampCandleTimerCoordinate(595, 600, 12)).toBe(572.5);
    expect(clampCandleTimerCoordinate(5, 20, 12)).toBe(10);
    expect(clampCandleTimerCoordinate(5, 10, 12)).toBe(5);
  });

  it('renders as an axis label tied to the live price and redraws only on changes', () => {
    let price: number | null = 100;
    let background = '#10b981';
    const timer = new CandleTimerPrimitive({
      getPrice: () => price,
      getBackgroundColor: () => background,
    });
    const views = timer.priceAxisViews();
    expect(views).toHaveLength(1);
    const view = views[0];
    expect(view.visible?.()).toBe(false);

    const { requestUpdate } = attachPrimitive(timer);
    timer.setEnabled(true);
    timer.setText('12:34');
    expect(requestUpdate).toHaveBeenCalledTimes(2);

    expect(view.visible?.()).toBe(true);
    expect(view.fixedCoordinate?.()).toBe(319);
    expect(view.coordinate()).toBeLessThan(-1000);
    expect(view.text()).toBe('12:34');
    expect(view.backColor()).toBe('#10b981');
    expect(view.textColor()).toBe('white');
    expect(view.tickVisible?.()).toBe(false);

    // Repeating the same values does not schedule extra chart redraws.
    timer.setText('12:34');
    timer.setEnabled(true);
    expect(requestUpdate).toHaveBeenCalledTimes(2);

    background = '#38bdf8';
    expect(view.textColor()).toBe('black');

    price = null;
    expect(view.visible?.()).toBe(false);
    expect(view.fixedCoordinate?.()).toBeUndefined();
  });

  it('hides while disabled, while off-screen, and after detaching', () => {
    const timer = new CandleTimerPrimitive({
      getPrice: () => 100,
      getBackgroundColor: () => '#f43f5e',
      initialText: '04:59',
      initialEnabled: true,
    });
    attachPrimitive(timer, { priceY: 300, height: 600 });
    expect(timer.priceAxisViews()[0].visible?.()).toBe(true);

    timer.setEnabled(false);
    expect(timer.priceAxisViews()[0].visible?.()).toBe(false);

    timer.setEnabled(true);
    const offscreen = new CandleTimerPrimitive({
      getPrice: () => 100,
      getBackgroundColor: () => '#f43f5e',
      initialText: '04:59',
      initialEnabled: true,
    });
    attachPrimitive(offscreen, { priceY: -200, height: 600 });
    expect(offscreen.priceAxisViews()[0].visible?.()).toBe(false);

    timer.detached();
    expect(timer.priceAxisViews()[0].visible?.()).toBe(false);
  });

  it('measures labels the same way Lightweight Charts does', () => {
    expect(lwcMeasureText('3645.00')).toBe('0000.00');
    expect(lwcMeasureText('01:03')).toBe('01:00');
    expect(lwcMeasureText('12:34:56')).toBe('10:00:00');
  });

  it('pads the timer label to the price label width with invisible spaces', () => {
    // "0640.00" is 7*7 = 49 wide; "01:00" is 35 wide -> 3 spaces (47) + thin (2) = 49.
    const padded = padTextToWidth('01:03', '3645.00', fakeMeasure);
    expect(padded).toBe('01:03   \u2009');
    expect(fakeMeasure(padded)).toBe(fakeMeasure('3645.00'));

    // Labels at least as wide as the price label stay untouched.
    expect(padTextToWidth('12:34:56', '3645.00', fakeMeasure)).toBe('12:34:56');
    expect(padTextToWidth('01:03', '01:03', fakeMeasure)).toBe('01:03');
    expect(padTextToWidth('', '3645.00', fakeMeasure)).toBe('');
    expect(padTextToWidth('01:03', '', fakeMeasure)).toBe('01:03');
    // A broken measurer can never cause an infinite loop or add padding.
    expect(padTextToWidth('01:03', '3645.00', () => 0)).toBe('01:03');
  });

  it('renders the timer badge at the same width as the live price label', () => {
    let priceText = '3645.00';
    const timer = new CandleTimerPrimitive({
      getPrice: () => 3645,
      getBackgroundColor: () => '#10b981',
      getPriceLabelText: () => priceText,
      measureText: fakeMeasure,
      initialText: '01:03',
      initialEnabled: true,
    });
    const view = timer.priceAxisViews()[0];

    expect(view.text().trimEnd()).toBe('01:03');
    expect(fakeMeasure(view.text())).toBe(fakeMeasure(priceText));

    // When the live price grows a digit, the timer badge widens with it.
    priceText = '13645.00';
    expect(fakeMeasure(view.text())).toBe(fakeMeasure(priceText));
    expect(view.text().trimEnd()).toBe('01:03');

    // Cached padding is stable while both texts are unchanged.
    expect(view.text()).toBe(view.text());
  });

  it('drops seconds only when a long countdown would outgrow a short price label', () => {
    let priceText = '7402.0'; // 6 chars -> 42
    const timer = new CandleTimerPrimitive({
      getPrice: () => 7402,
      getBackgroundColor: () => '#10b981',
      getPriceLabelText: () => priceText,
      measureText: fakeMeasure,
      initialText: '',
      initialEnabled: true,
    });
    timer.setText('05:42:41', '05:42');
    const view = timer.priceAxisViews()[0];
    // "05:42:41" would be 56 wide (> 42), so the compact 35-wide "05:42" is used and padded.
    expect(timer.visibleText()).toBe('05:42');
    expect(fakeMeasure(view.text())).toBe(fakeMeasure(priceText));
    expect(view.text()).not.toContain(':41');

    // With a wide enough price label the seconds come back and match its width.
    priceText = '13645.00'; // 8 chars -> 56
    expect(timer.visibleText()).toBe('05:42:41');
    expect(fakeMeasure(view.text())).toBe(fakeMeasure(priceText));
  });

  it('does not request a chart redraw while the compact badge text is unchanged', () => {
    const timer = new CandleTimerPrimitive({
      getPrice: () => 7402,
      getBackgroundColor: () => '#10b981',
      getPriceLabelText: () => '7402.0',
      measureText: fakeMeasure,
      initialText: '',
      initialEnabled: true,
    });
    const { requestUpdate } = attachPrimitive(timer);
    timer.setText('05:42:41', '05:42');
    expect(requestUpdate).toHaveBeenCalledTimes(1);
    requestUpdate.mockClear();

    // Seconds tick, but the compact badge shown on the axis stays "05:42".
    timer.setText('05:42:40', '05:42');
    expect(requestUpdate).not.toHaveBeenCalled();

    // Crossing a minute boundary does redraw.
    timer.setText('05:41:59', '05:41');
    expect(requestUpdate).toHaveBeenCalledTimes(1);
  });
});
