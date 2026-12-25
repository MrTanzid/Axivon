import { describe, expect, it, vi } from 'vitest';
import {
  CandleTimerPrimitive,
  candlePriceLabelHeight,
  candleTimerLabelHeight,
  candleTimerStackOffset,
  clampCandleTimerCoordinate,
  contrastTextColor,
} from '../src/chart/candleTimerPrimitive';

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
});
