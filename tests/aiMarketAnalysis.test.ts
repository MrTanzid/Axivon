import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  parseForexFactoryCalendar,
  pickLatestHighImpactDay,
  processAiMarketAnalysis,
} from '../api/ai-market-analysis';

// Minimal fixture mirroring the real Forex Factory calendar table markup:
// the date cell only appears on the first row of each day, impact icons are
// icon--ff-impact-red (high) / -ora (medium) / -yel (low).
const FIXTURE_HTML = `
<table>
  <tbody>
    <tr class="calendar__row">
      <td class="calendar__cell calendar__date" rowspan="2"><span class="date">Tue <span>Dec 19</span></span></td>
      <td class="calendar__cell calendar__time">1:30pm</td>
      <td class="calendar__cell calendar__currency">USD</td>
      <td class="calendar__cell calendar__impact"><span class="icon icon--ff-impact-red"></span></td>
      <td class="calendar__cell calendar__event"><div class="calendar__event-wrapper"><span class="calendar__event-title-wrapper"><span class="calendar__event-title">Non-Farm Employment Change</span></span></div></td>
      <td class="calendar__cell calendar__actual"></td>
      <td class="calendar__cell calendar__forecast">180K</td>
      <td class="calendar__cell calendar__previous">210K</td>
    </tr>
    <tr class="calendar__row calendar__row--alt">
      <td class="calendar__cell calendar__time">3:00pm</td>
      <td class="calendar__cell calendar__currency">JPY</td>
      <td class="calendar__cell calendar__impact"><span class="icon icon--ff-impact-red"></span></td>
      <td class="calendar__cell calendar__event"><div class="calendar__event-wrapper"><span class="calendar__event-title-wrapper"><span class="calendar__event-title">BOJ Policy Rate</span></span></div></td>
      <td class="calendar__cell calendar__actual"></td>
      <td class="calendar__cell calendar__forecast">0.50%</td>
      <td class="calendar__cell calendar__previous">0.50%</td>
    </tr>
    <tr class="calendar__row calendar__row--alt">
      <td class="calendar__cell calendar__time">5:00pm</td>
      <td class="calendar__cell calendar__currency">EUR</td>
      <td class="calendar__cell calendar__impact"><span class="icon icon--ff-impact-ora"></span></td>
      <td class="calendar__cell calendar__event"><div class="calendar__event-wrapper"><span class="calendar__event-title-wrapper"><span class="calendar__event-title">German Prelim CPI m/m</span></span></div></td>
      <td class="calendar__cell calendar__actual"></td>
      <td class="calendar__cell calendar__forecast">0.1%</td>
      <td class="calendar__cell calendar__previous">0.2%</td>
    </tr>
    <tr class="calendar__row">
      <td class="calendar__cell calendar__date" rowspan="2"><span class="date">Wed <span>Dec 20</span></span></td>
      <td class="calendar__cell calendar__time">8:30pm</td>
      <td class="calendar__cell calendar__currency">USD</td>
      <td class="calendar__cell calendar__impact"><span class="icon icon--ff-impact-red"></span></td>
      <td class="calendar__cell calendar__event"><div class="calendar__event-wrapper"><span class="calendar__event-title-wrapper"><span class="calendar__event-title">Core CPI m/m</span></span></div></td>
      <td class="calendar__cell calendar__actual"><span class="">0.3%</span></td>
      <td class="calendar__cell calendar__forecast">0.2%</td>
      <td class="calendar__cell calendar__previous">0.4%</td>
    </tr>
    <tr class="calendar__row calendar__row--alt">
      <td class="calendar__cell calendar__time">9:00pm</td>
      <td class="calendar__cell calendar__currency">GBP</td>
      <td class="calendar__cell calendar__impact"><span class="icon icon--ff-impact-yel"></span></td>
      <td class="calendar__cell calendar__event"><div class="calendar__event-wrapper"><span class="calendar__event-title-wrapper"><span class="calendar__event-title">BOE Gov Bailey Speaks</span></span></div></td>
      <td class="calendar__cell calendar__actual"></td>
      <td class="calendar__cell calendar__forecast"></td>
      <td class="calendar__cell calendar__previous"></td>
    </tr>
  </tbody>
</table>`;

const fakeAnalysis = {
  overallDirection: 'neutral',
  overallReasoning: 'Mixed macro releases keep directional conviction balanced.',
  forexAnalysis: [],
  commoditiesAnalysis: [
    { symbol: 'XAUUSD', direction: 'neutral', confidence: 'low', keyDrivers: [], summary: 's' },
    { symbol: 'XAGUSD', direction: 'neutral', confidence: 'low', keyDrivers: [], summary: 's' },
    { symbol: 'USOIL', direction: 'neutral', confidence: 'low', keyDrivers: [], summary: 's' },
    { symbol: 'UKOIL', direction: 'neutral', confidence: 'low', keyDrivers: [], summary: 's' },
  ],
  indicesAnalysis: [],
  riskFactors: [],
  analysisDate: '2026-12-19',
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Forex Factory calendar parsing', () => {
  it('parses rows with carried-forward dates, impact levels and figures', () => {
    const rows = parseForexFactoryCalendar(FIXTURE_HTML, new Date('2026-12-19T12:00:00Z'));

    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({
      dateIso: '2026-12-19',
      time: '1:30pm',
      currency: 'USD',
      event: 'Non-Farm Employment Change',
      impact: 'high',
      actual: '',
      forecast: '180K',
      previous: '210K',
    });
    // Second row has no date cell, so the previous day carries forward.
    expect(rows[1].dateIso).toBe('2026-12-19');
    expect(rows[1].impact).toBe('high');
    expect(rows[4]).toMatchObject({ dateIso: '2026-12-20', impact: 'low' });
  });

  it('picks the latest date with High-impact events', () => {
    const rows = parseForexFactoryCalendar(FIXTURE_HTML, new Date('2026-12-19T12:00:00Z'));
    const latest = pickLatestHighImpactDay(rows, null, new Date('2026-12-19T12:00:00Z'));

    expect(latest?.date).toBe('2026-12-19');
    expect(latest?.events.map((e) => e.event)).toEqual([
      'Non-Farm Employment Change',
      'BOJ Policy Rate',
    ]);
  });

  it('respects the currency scope when selecting the latest day', () => {
    const rows = parseForexFactoryCalendar(FIXTURE_HTML, new Date('2026-12-19T12:00:00Z'));

    const usdOnly = pickLatestHighImpactDay(rows, ['USD'], new Date('2026-12-19T12:00:00Z'));
    expect(usdOnly?.date).toBe('2026-12-19');
    expect(usdOnly?.events).toHaveLength(1);

    expect(pickLatestHighImpactDay(rows, ['AUD'], new Date('2026-12-19T12:00:00Z'))).toBeNull();
  });

  it('picks today if today has High-impact news, otherwise next day, otherwise day after next', () => {
    const sampleRows = [
      { dateIso: '2026-12-18', time: '08:30', currency: 'CAD', event: 'CPI m/m', impact: 'high' as const, actual: '', forecast: '-0.4%', previous: '0.2%' },
      { dateIso: '2026-12-19', time: '08:30', currency: 'USD', event: 'PPI m/m', impact: 'high' as const, actual: '', forecast: '-0.2%', previous: '0.3%' },
    ];

    // Today (Dec 18) has High-impact news -> picks Dec 18
    const todayPick = pickLatestHighImpactDay(sampleRows, null, new Date('2026-12-18T10:00:00Z'));
    expect(todayPick?.date).toBe('2026-12-18');

    // Today (Dec 17) has no High-impact news -> picks next day (Dec 18)
    const nextDayPick = pickLatestHighImpactDay(sampleRows, null, new Date('2026-12-17T10:00:00Z'));
    expect(nextDayPick?.date).toBe('2026-12-18');

    // Today (Dec 17) and next day (Dec 18) have no USD High-impact news -> picks day after next (Dec 19)
    const afterNextPick = pickLatestHighImpactDay(sampleRows, ['USD'], new Date('2026-12-17T10:00:00Z'));
    expect(afterNextPick?.date).toBe('2026-12-19');
    expect(afterNextPick?.events[0].event).toBe('PPI m/m');
  });

  it('excludes past dates and already-released events so only upcoming news is analyzed', () => {
    const pastOnlyRows = [
      { dateIso: '2026-12-10', time: '08:30', currency: 'USD', event: 'Core CPI', impact: 'high' as const, actual: '0.3%', forecast: '0.2%', previous: '0.4%' },
      { dateIso: '2026-12-11', time: '08:30', currency: 'JPY', event: 'BOJ Rate', impact: 'high' as const, actual: '', forecast: '0.5%', previous: '0.5%' },
    ];

    expect(pickLatestHighImpactDay(pastOnlyRows, null, new Date('2026-12-16T10:00:00Z'))).toBeNull();

    const sameDayMixed = [
      { dateIso: '2026-12-16', time: '08:30', timestampMs: Date.parse('2026-12-16T08:30:00Z'), currency: 'USD', event: 'Already Released CPI', impact: 'high' as const, actual: '0.3%', forecast: '0.2%', previous: '0.2%' },
      { dateIso: '2026-12-16', time: '09:00', timestampMs: Date.parse('2026-12-16T09:00:00Z'), currency: 'EUR', event: 'Passed Timestamp Speech', impact: 'high' as const, actual: '', forecast: '', previous: '' },
      { dateIso: '2026-12-16', time: '14:00', timestampMs: Date.parse('2026-12-16T14:00:00Z'), currency: 'USD', event: 'Upcoming FOMC Rate', impact: 'high' as const, actual: '', forecast: '4.50%', previous: '4.75%' },
    ];

    const upcoming = pickLatestHighImpactDay(sameDayMixed, null, new Date('2026-12-16T10:00:00Z'));
    expect(upcoming?.date).toBe('2026-12-16');
    expect(upcoming?.events.map((e) => e.event)).toEqual(['Upcoming FOMC Rate']);
  });
});

describe('processAiMarketAnalysis with calendar news', () => {
  it('injects the latest High-impact events into the NVIDIA NIM prompt and returns them', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));
    let nimPrompt = '';
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes('faireconomy.media')) {
        return new Response('Not Found', { status: 404 });
      }
      if (String(url).includes('forexfactory.com')) {
        return new Response(FIXTURE_HTML, { status: 200 });
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        messages: Array<{ content: string }>;
      };
      nimPrompt = body.messages[0].content;
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(fakeAnalysis) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await processAiMarketAnalysis(
      { currencyFilter: 'USD,JPY' },
      undefined,
      { NVIDIA_API_KEY: 'test-key', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' }
    );

    expect(result.status).toBe(200);
    expect(nimPrompt).toContain('Non-Farm Employment Change');
    expect(nimPrompt).toContain('BOJ Policy Rate');
    expect(nimPrompt).toContain('forecast 180K');
    expect(nimPrompt).toContain('Major Commodities: XAUUSD, XAGUSD, USOIL, UKOIL');
    // The earlier day's event must not leak into the prompt.
    expect(nimPrompt).not.toContain('Core CPI m/m');
    expect(result.body.latestHighImpactNews).toMatchObject({
      date: expect.stringMatching(/12-19$/),
      events: [{ currency: 'USD' }, { currency: 'JPY' }],
    });
  });

  it('still analyzes when the calendar feed is unavailable', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes('faireconomy.media') || String(url).includes('forexfactory.com')) {
        return new Response('Not Found', { status: 404 });
      }
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(fakeAnalysis) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await processAiMarketAnalysis(
      {},
      undefined,
      { NVIDIA_API_KEY: 'test-key', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' }
    );

    expect(result.status).toBe(200);
    expect(result.body.latestHighImpactNews).toBeNull();
  });

  it('supports analyzing a custom pair when symbols[] is provided', async () => {
    let nimPrompt = '';
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes('faireconomy.media') || String(url).includes('forexfactory.com')) {
        return new Response('Not Found', { status: 404 });
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        messages: Array<{ content: string }>;
      };
      nimPrompt = body.messages[0].content;
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  customAnalysis: [
                    {
                      symbol: 'GBPJPY',
                      direction: 'bullish',
                      confidence: 'medium',
                      keyDrivers: ['UK CPI', 'BOJ Policy Rate'],
                      summary: 'Higher UK yields relative to Japan support GBPJPY.',
                    },
                  ],
                  analysisDate: '2026-12-13',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await processAiMarketAnalysis(
      { symbols: ['gbpjpy'] },
      undefined,
      { NVIDIA_API_KEY: 'test-key', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' }
    );

    expect(result.status).toBe(200);
    expect(nimPrompt).toContain('Requested Instruments: GBPJPY');
    expect(result.body.customAnalysis).toEqual([
      {
        symbol: 'GBPJPY',
        direction: 'bullish',
        confidence: 'medium',
        keyDrivers: ['UK CPI', 'BOJ Policy Rate'],
        summary: 'Higher UK yields relative to Japan support GBPJPY.',
      },
    ]);
  });
});
