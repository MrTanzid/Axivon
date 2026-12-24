import * as cheerio from 'cheerio';
import {
  applyApiSecurityHeaders,
  checkRateLimit,
  getClientIp,
  readBoundedJsonBody,
  sanitizePromptToken,
  verifyAuthenticatedUser,
  verifyProPlan,
  type NodeLikeRequest,
  type NodeLikeResponse,
} from './_lib/security.js';

export interface MarketAnalysisRequest {
  currencies?: string[];
  symbols?: string[];
  /** Comma-separated currency filter mirroring the calendar widget (e.g. "USD,EUR,GBP,JPY"). Empty string = all currencies. */
  currencyFilter?: string;
}

export interface HighImpactEvent {
  date: string; // ISO yyyy-mm-dd of the analyzed (latest) day
  time: string;
  currency: string;
  event: string;
  actual: string;
  forecast: string;
  previous: string;
}

export interface LatestHighImpactNews {
  date: string;
  events: HighImpactEvent[];
}

const FOREXFACTORY_CALENDAR_URL = 'https://www.forexfactory.com/calendar';
const FOREXFACTORY_THISWEEK_JSON_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const FOREXFACTORY_NEXTWEEK_JSON_URL = 'https://nfs.faireconomy.media/ff_calendar_nextweek.json';
const MAX_EVENTS_FOR_PROMPT = 40;
const MAX_ANALYSIS_BODY_BYTES = 64 * 1024;
const ANALYSIS_RATE_LIMIT_MAX = 12;
const ANALYSIS_RATE_LIMIT_WINDOW_MS = 60_000;

const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

interface ParsedCalendarRow {
  dateIso: string;
  time: string;
  timestampMs?: number;
  currency: string;
  event: string;
  impact: 'high' | 'medium' | 'low' | 'holiday';
  actual: string;
  forecast: string;
  previous: string;
}

function parseCalendarDateLabel(label: string, today: Date): string | null {
  // Forex Factory date cells look like "Mon Dec 7" (no year). Resolve to the
  // nearest matching date within +-6 months of today to handle year rollovers.
  const match = label.match(/([A-Z][a-z]{2})\s+(\d{1,2})/);
  if (!match || !(match[1] in MONTHS)) return null;
  const month = MONTHS[match[1]];
  const day = Number(match[2]);

  const candidates = [-1, 0, 1].map((offset) => {
    const d = new Date(Date.UTC(today.getUTCFullYear() + offset, month, day));
    return d;
  });
  const todayMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  candidates.sort((a, b) => Math.abs(a.getTime() - todayMs) - Math.abs(b.getTime() - todayMs));
  const best = candidates[0];
  return best.toISOString().split('T')[0];
}

function cellText($row: ReturnType<cheerio.CheerioAPI>, selector: string): string {
  return $row.find(selector).first().text().replace(/\s+/g, ' ').trim();
}

/**
 * Parses the Forex Factory calendar HTML table. Every row carries an impact
 * icon (icon--ff-impact-red = high, -ora = medium, -yel = low, -gra =
 * holiday); the date only appears on the first row of each day and is
 * carried forward to the following rows.
 */
export function parseForexFactoryCalendar(html: string, now: Date = new Date()): ParsedCalendarRow[] {
  const $ = cheerio.load(html);
  const rows: ParsedCalendarRow[] = [];
  let currentDateIso: string | null = null;

  $('tr.calendar__row').each((_, row) => {
    const $row = $(row);
    const dateCell = $row.find('td.calendar__date').first();
    const dateLabel = dateCell.text().replace(/\s+/g, ' ').trim();
    if (dateLabel) {
      currentDateIso = parseCalendarDateLabel(dateLabel, now) ?? currentDateIso;
    }
    if (!currentDateIso) return;

    const impactClass = $row.find('td.calendar__impact span').first().attr('class') ?? '';
    const impact: ParsedCalendarRow['impact'] = impactClass.includes('icon--ff-impact-red')
      ? 'high'
      : impactClass.includes('icon--ff-impact-ora')
        ? 'medium'
        : impactClass.includes('icon--ff-impact-gra')
          ? 'holiday'
          : 'low';

    const currency = cellText($row, 'td.calendar__currency');
    const event = cellText($row, 'td.calendar__event .calendar__event-title');
    if (!currency || !event) return;

    rows.push({
      dateIso: currentDateIso,
      time: cellText($row, 'td.calendar__time'),
      currency,
      event,
      impact,
      actual: cellText($row, 'td.calendar__actual'),
      forecast: cellText($row, 'td.calendar__forecast'),
      previous: cellText($row, 'td.calendar__previous'),
    });
  });

  return rows;
}

/**
 * Returns true only for events that have NOT yet occurred or been released.
 * Events with an actual figure, a past calendar date, or a passed timestamp are excluded.
 */
function isUpcomingEvent(row: ParsedCalendarRow, now: Date): boolean {
  if (row.actual.trim() !== '') return false;
  const todayIso = now.toISOString().split('T')[0];
  if (row.dateIso < todayIso) return false;
  if (row.timestampMs !== undefined && row.timestampMs <= now.getTime()) return false;
  return true;
}

/**
 * Picks the earliest upcoming calendar date (>= today) that has un-released
 * High-impact events. Past events and already-released events are never included.
 */
export function pickLatestHighImpactDay(
  rows: ParsedCalendarRow[],
  currencies: string[] | null,
  now: Date = new Date()
): LatestHighImpactNews | null {
  const allowed = currencies && currencies.length > 0 ? new Set(currencies) : null;
  const highRows = rows.filter(
    (r) =>
      r.impact === 'high' &&
      (!allowed || allowed.has(r.currency)) &&
      isUpcomingEvent(r, now)
  );
  if (highRows.length === 0) return null;

  const uniqueDates = Array.from(new Set(highRows.map((r) => r.dateIso))).sort();
  const targetDate = uniqueDates[0];

  const events = highRows
    .filter((r) => r.dateIso === targetDate)
    .map((r) => ({
      date: r.dateIso,
      time: r.time,
      currency: r.currency,
      event: r.event,
      actual: r.actual,
      forecast: r.forecast,
      previous: r.previous,
    }));

  return { date: targetDate, events };
}

interface FairEconomyEvent {
  title?: string;
  country?: string;
  date?: string;
  impact?: string;
  forecast?: string;
  previous?: string;
  actual?: string;
}

function parseFairEconomyJson(items: FairEconomyEvent[]): ParsedCalendarRow[] {
  const rows: ParsedCalendarRow[] = [];
  for (const item of items) {
    const rawDate = (item.date ?? '').trim();
    const currency = (item.country ?? '').trim().toUpperCase();
    const event = (item.title ?? '').trim();
    if (!rawDate || !currency || !event) continue;

    // Preserve the local calendar date/time from the feed's ISO string (e.g. "2026-12-14T08:30:00-05:00")
    const dateMatch = rawDate.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    const dateIso = dateMatch ? dateMatch[1] : rawDate.slice(0, 10);
    const time = dateMatch ? dateMatch[2] : '';
    const parsedMs = Date.parse(rawDate);
    const timestampMs = Number.isFinite(parsedMs) ? parsedMs : undefined;

    const rawImpact = (item.impact ?? '').trim().toLowerCase();
    const impact: ParsedCalendarRow['impact'] =
      rawImpact === 'high'
        ? 'high'
        : rawImpact === 'medium'
          ? 'medium'
          : rawImpact === 'holiday'
            ? 'holiday'
            : 'low';

    rows.push({
      dateIso,
      time,
      timestampMs,
      currency,
      event,
      impact,
      actual: (item.actual ?? '').trim(),
      forecast: (item.forecast ?? '').trim(),
      previous: (item.previous ?? '').trim(),
    });
  }
  return rows;
}

async function fetchFairEconomyJson(url: string): Promise<ParsedCalendarRow[]> {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => [])) as FairEconomyEvent[];
  return Array.isArray(data) ? parseFairEconomyJson(data) : [];
}

async function fetchLatestHighImpactNews(
  currencyFilter: string | undefined,
  now: Date = new Date()
): Promise<LatestHighImpactNews | null> {
  const currencies = (currencyFilter ?? '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  const todayIso = now.toISOString().split('T')[0];

  // Prefer the unblocked ForexFactory JSON feed; fall back to next week's feed
  // if this week has no remaining High-impact events on or after today.
  try {
    const thisWeekRows = await fetchFairEconomyJson(FOREXFACTORY_THISWEEK_JSON_URL);
    if (thisWeekRows.length > 0) {
      const picked = pickLatestHighImpactDay(thisWeekRows, currencies, now);
      if (picked && picked.date >= todayIso) {
        return picked;
      }
      const nextWeekRows = await fetchFairEconomyJson(FOREXFACTORY_NEXTWEEK_JSON_URL);
      if (nextWeekRows.length > 0) {
        const nextPicked = pickLatestHighImpactDay(nextWeekRows, currencies, now);
        if (nextPicked && nextPicked.date >= todayIso) return nextPicked;
      }
      return null;
    }
  } catch {
    // Fall through to HTML calendar fallback
  }

  const res = await fetch(FOREXFACTORY_CALENDAR_URL, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;

  const html = await res.text();
  const picked = pickLatestHighImpactDay(parseForexFactoryCalendar(html, now), currencies, now);
  // Only return news for today or upcoming dates - never return previous news
  if (picked && picked.date >= todayIso) {
    return picked;
  }
  return null;
}

interface HttpResult {
  status: number;
  body: Record<string, unknown>;
}

const MAJOR_FOREX_PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD'
];

const MAJOR_COMMODITIES = [
  'XAUUSD', 'XAGUSD', 'USOIL', 'UKOIL'
];

const MAJOR_INDICES = [
  'US30', 'SPX500', 'NAS100', 'GER40', 'UK100', 'JPN225'
];

const NVIDIA_NIM_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';
const DEFAULT_NVIDIA_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const FALLBACK_NVIDIA_MODELS = [
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
];
const TOTAL_NIM_BUDGET_MS = 42_000;
const PER_MODEL_TIMEOUT_MS = 22_000;
const MIN_ATTEMPT_BUDGET_MS = 4_000;

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const stripped = withoutThink
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(stripped) as Record<string, unknown>;
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeDirection(val: unknown): 'bullish' | 'bearish' | 'neutral' {
  const s = String(val ?? '').trim().toLowerCase();
  if (s === 'bullish' || s.includes('bull')) return 'bullish';
  if (s === 'bearish' || s.includes('bear')) return 'bearish';
  return 'neutral';
}

function normalizeConfidence(val: unknown): 'high' | 'medium' | 'low' {
  const s = String(val ?? '').trim().toLowerCase();
  if (s === 'high') return 'high';
  if (s === 'low') return 'low';
  return 'medium';
}

function normalizeReasons(
  arr: unknown
): Array<{ factor: string; impact: 'bullish' | 'bearish' | 'neutral'; point: string }> | undefined {
  if (!Array.isArray(arr)) return undefined;
  const cleaned = arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      factor: String(item.factor ?? '').trim().slice(0, 32),
      impact: normalizeDirection(item.impact),
      point: String(item.point ?? '').trim(),
    }))
    .filter((r) => r.point.length > 0)
    .slice(0, 3);
  return cleaned.length > 0 ? cleaned : undefined;
}

function normalizeInstruments(arr: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const normalized: Record<string, unknown> = {
        ...item,
        symbol: String(item.symbol ?? '').trim(),
        direction: normalizeDirection(item.direction),
        confidence: normalizeConfidence(item.confidence),
        keyDrivers: Array.isArray(item.keyDrivers) ? item.keyDrivers.map(String) : [],
        summary: String(item.summary ?? ''),
      };
      if (typeof item.headline === 'string' && item.headline.trim()) {
        normalized.headline = item.headline.trim();
      }
      const reasons = normalizeReasons(item.reasons);
      if (reasons) {
        normalized.reasons = reasons;
      }
      if (typeof item.flipRisk === 'string' && item.flipRisk.trim()) {
        normalized.flipRisk = item.flipRisk.trim();
      }
      return normalized;
    });
}

const CUSTOM_PAIR_JSON_SPEC = `{
  "customAnalysis": [
    {
      "symbol": "GBPJPY",
      "direction": "bullish" | "bearish" | "neutral",
      "confidence": "high" | "medium" | "low",
      "headline": "string (max 10 words: the single sharpest takeaway)",
      "reasons": [
        {
          "factor": "string (1-2 word label, e.g. 'Catalyst', 'Rate Gap', 'USD Tone')",
          "impact": "bullish" | "bearish" | "neutral",
          "point": "string (max 10 words: cause -> effect with exact figure)"
        }
      ],
      "flipRisk": "string (max 10 words: what would flip this direction)",
      "keyDrivers": ["string (3-5 words max each)"],
      "summary": "string (1 crisp sentence, max 18 words)"
    }
  ],
  "analysisDate": "YYYY-MM-DD"
}`;

const MARKET_ANALYSIS_JSON_SPEC = `{
  "overallDirection": "bullish" | "bearish" | "neutral",
  "overallReasoning": "string (1-2 crisp sentences, max 28 words)",
  "forexAnalysis": [
    {
      "symbol": "EURUSD",
      "direction": "bullish" | "bearish" | "neutral",
      "confidence": "high" | "medium" | "low",
      "headline": "string (max 10 words)",
      "reasons": [
        {
          "factor": "string (1-2 words)",
          "impact": "bullish" | "bearish" | "neutral",
          "point": "string (max 10 words)"
        }
      ],
      "flipRisk": "string (max 10 words)",
      "keyDrivers": ["string (3-5 words max each)"],
      "summary": "string (1 crisp sentence, max 18 words)"
    }
  ],
  "commoditiesAnalysis": [
    {
      "symbol": "XAUUSD",
      "direction": "bullish" | "bearish" | "neutral",
      "confidence": "high" | "medium" | "low",
      "headline": "string (max 10 words)",
      "reasons": [
        {
          "factor": "string (1-2 words)",
          "impact": "bullish" | "bearish" | "neutral",
          "point": "string (max 10 words)"
        }
      ],
      "flipRisk": "string (max 10 words)",
      "keyDrivers": ["string (3-5 words max each)"],
      "summary": "string (1 crisp sentence, max 18 words)"
    }
  ],
  "indicesAnalysis": [
    {
      "symbol": "US30",
      "direction": "bullish" | "bearish" | "neutral",
      "confidence": "high" | "medium" | "low",
      "headline": "string (max 10 words)",
      "reasons": [
        {
          "factor": "string (1-2 words)",
          "impact": "bullish" | "bearish" | "neutral",
          "point": "string (max 10 words)"
        }
      ],
      "flipRisk": "string (max 10 words)",
      "keyDrivers": ["string (3-5 words max each)"],
      "summary": "string (1 crisp sentence, max 18 words)"
    }
  ],
  "riskFactors": ["string"],
  "analysisDate": "YYYY-MM-DD"
}`;

function formatEventLine(e: HighImpactEvent): string {
  const parts = [`- [${e.time || 'Time TBC'}] ${e.currency} ${e.event}`];
  const figures: string[] = [];
  if (e.forecast) figures.push(`forecast ${e.forecast}`);
  if (e.previous) figures.push(`previous ${e.previous}`);
  if (e.actual) figures.push(`actual ${e.actual}`);
  if (figures.length > 0) parts.push(`(${figures.join(' · ')})`);
  return parts.join(' ');
}

function buildMarketAnalysisPrompt(
  latestNews: LatestHighImpactNews | null,
  customSymbols: string[] = []
): string {
  const today = new Date().toISOString().split('T')[0];
  const forexPairs = MAJOR_FOREX_PAIRS.join(', ');
  const commodities = MAJOR_COMMODITIES.join(', ');
  const indices = MAJOR_INDICES.join(', ');

  const lines: string[] = [
    'You are a senior macroeconomic analyst specializing in forex, commodities, and equity indices.',
    `Today's date: ${today}.`,
  ];

  if (latestNews && latestNews.events.length > 0) {
    const shown = latestNews.events.slice(0, MAX_EVENTS_FOR_PROMPT);
    const newsDate = new Date(`${latestNews.date}T00:00:00Z`).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
    lines.push(
      '',
      `The PRIMARY input for this analysis is the UPCOMING scheduled HIGH-impact economic news (${newsDate}). Past or already-released events are excluded:`,
      '',
      ...shown.map(formatEventLine),
      '',
      'Analyze ONLY these upcoming releases:',
      '- Compare consensus forecast vs previous reading to assess whether markets expect tightening/hawkishness (currency bullish) or easing/dovishness (currency bearish), and note the surprise risk.',
      '- For FX pairs (BASE/QUOTE), weigh the net divergence between the base currency and quote currency (e.g. hawkish USD + dovish EUR = bearish EURUSD).',
      '- For metals (XAUUSD/XAGUSD), weigh USD rate/yield expectations and inflation hedges; for oil (USOIL/UKOIL), weigh growth/demand expectations; for indices, weigh growth vs rate-tightening pressure.',
      '- Keep headline <= 10 words, each reason point <= 10 words, flipRisk <= 10 words, and summary <= 18 words. No filler phrases.'
    );
  } else {
    lines.push(
      '',
      'No upcoming High-impact calendar releases are currently scheduled in the near-term feed.',
      'Do NOT cite past or released news. Return "neutral" direction with "low" confidence, a crisp headline (e.g. "Range-bound: no high-impact catalysts"), 2 short reasons (<= 10 words each), and a short flipRisk (<= 10 words).'
    );
  }

  if (customSymbols.length > 0) {
    lines.push(
      '',
      'Determine the likely directional bias specifically for the user-requested instrument(s):',
      '',
      `Requested Instruments: ${customSymbols.join(', ')}`,
      '',
      'Rules:',
      '1. HARD FACTS ONLY: Cite exact event names and numeric figures (forecast vs previous) from the calendar above. Never invent numbers.',
      '2. Provide direction (bullish/bearish/neutral) and confidence (high/medium/low) for EACH requested instrument.',
      '3. Be ultra-scannable (NO paragraphs): "headline" (max 10 words) states the bias takeaway; "reasons" has 2-3 crisp bullets, each with a 1-2 word "factor", its directional "impact", and a short "point" (max 10 words showing cause -> effect).',
      '4. Include "flipRisk" (max 10 words) naming the trigger that would invalidate the direction, plus 2-3 short "keyDrivers" tags (3-5 words max) and a 1-sentence "summary" (max 18 words).',
      '5. Return ONLY a valid JSON object matching this exact structure (no markdown fences or extra commentary):',
      CUSTOM_PAIR_JSON_SPEC,
      '6. If uncertain due to limited data or conflicting releases, use "neutral" direction with "low" confidence and state the exact data gap concisely.'
    );
  } else {
    lines.push(
      '',
      'Determine the likely directional bias for:',
      '',
      `Major Forex Pairs: ${forexPairs}`,
      `Major Commodities: ${commodities} (XAUUSD = Gold, XAGUSD = Silver, USOIL = WTI Crude, UKOIL = Brent Crude)`,
      `Major Indices: ${indices}`,
      '',
      'Rules:',
      '1. HARD FACTS ONLY: Cite exact event names and numeric figures (forecast vs previous) from the calendar above. Never invent numbers.',
      '2. Provide direction (bullish/bearish/neutral) and confidence (high/medium/low) for EACH instrument.',
      '3. Be ultra-scannable (NO paragraphs): "headline" (max 10 words) states the bias takeaway; "reasons" has 2-3 crisp bullets, each with a 1-2 word "factor", its directional "impact", and a short "point" (max 10 words showing cause -> effect).',
      '4. Include "flipRisk" (max 10 words) naming the trigger that would invalidate the direction, plus 2-3 short "keyDrivers" tags (3-5 words max) and a 1-sentence "summary" (max 18 words).',
      '5. Identify 3-5 short overarching risk factors/uncertainties for the market.',
      '6. Return ONLY a valid JSON object matching this exact structure (no markdown fences or extra commentary):',
      MARKET_ANALYSIS_JSON_SPEC,
      '7. If uncertain due to limited data or conflicting releases, use "neutral" direction with "low" confidence and state the exact data gap concisely.'
    );
  }

  return lines.join('\n');
}

export async function processAiMarketAnalysis(
  body: MarketAnalysisRequest,
  authHeader: string | undefined,
  env: Record<string, string | undefined> = process.env,
  clientIp: string = 'unknown'
): Promise<HttpResult> {
  const authCheck = await verifyAuthenticatedUser(
    authHeader,
    env,
    'Sign in required for AI market analysis.'
  );
  if ('status' in authCheck) {
    return { status: authCheck.status, body: { error: authCheck.message } };
  }

  const proCheck = await verifyProPlan(authCheck.userId, authCheck.email, env);
  if ('status' in proCheck) {
    return { status: proCheck.status, body: { error: proCheck.message, requiresPro: true } };
  }

  if (env.NODE_ENV !== 'test' && env.VITEST !== 'true' && process.env.VITEST !== 'true') {
    const rate = checkRateLimit(
      `market:${authCheck.userId}:${clientIp}`,
      ANALYSIS_RATE_LIMIT_MAX,
      ANALYSIS_RATE_LIMIT_WINDOW_MS
    );
    if (!rate.allowed) {
      return {
        status: 429,
        body: { error: `Too many requests. Please retry in ${rate.retryAfterSeconds}s.` },
      };
    }
  }

  const apiKey = (env.NVIDIA_API_KEY || '').trim().replace(/^["']|["']$/g, '');
  if (!apiKey) {
    return {
      status: 503,
      body: {
        error:
          'NVIDIA NIM API key is not configured. Add NVIDIA_API_KEY to your server environment variables.',
      },
    };
  }

  const envModel = (env.NVIDIA_MODEL || '').trim().replace(/^["']|["']$/g, '');
  const primaryModel = envModel || DEFAULT_NVIDIA_MODEL;
  const candidateModels = Array.from(
    new Set([primaryModel, DEFAULT_NVIDIA_MODEL, ...FALLBACK_NVIDIA_MODELS])
  );

  const customSymbols = Array.isArray(body.symbols)
    ? body.symbols
        .map((s) => sanitizePromptToken(s, 16).toUpperCase().replace(/[^A-Z0-9._/-]/g, ''))
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const safeCurrencyFilter = body.currencyFilter
    ? sanitizePromptToken(body.currencyFilter, 64).replace(/[^A-Za-z, ]/g, '')
    : undefined;

  // Ensure currencies of any requested symbols (e.g. AUDUSD -> AUD, USD) are included
  // when a currency filter is active, so symbol-specific upcoming news isn't hidden.
  let effectiveCurrencyFilter = safeCurrencyFilter;
  if (safeCurrencyFilter && customSymbols.length > 0) {
    const baseSet = new Set(
      safeCurrencyFilter
        .split(',')
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean)
    );
    const KNOWN_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'];
    for (const sym of customSymbols) {
      for (const ccy of KNOWN_CCYS) {
        if (sym.includes(ccy)) baseSet.add(ccy);
      }
      if (sym.includes('XAU') || sym.includes('XAG') || sym.includes('USOIL') || sym.includes('US30') || sym.includes('SPX') || sym.includes('NAS')) {
        baseSet.add('USD');
      }
      if (sym.includes('GER')) baseSet.add('EUR');
      if (sym.includes('UK100') || sym.includes('UKOIL')) baseSet.add('GBP');
      if (sym.includes('JPN')) baseSet.add('JPY');
    }
    effectiveCurrencyFilter = Array.from(baseSet).join(',');
  }

  // Pull the next upcoming day's High-impact releases from the live calendar so the
  // AI analyzes only upcoming news, never past/released events.
  let latestHighImpactNews: LatestHighImpactNews | null = null;
  try {
    latestHighImpactNews = await fetchLatestHighImpactNews(effectiveCurrencyFilter);
  } catch {
    latestHighImpactNews = null;
  }

  const promptText = buildMarketAnalysisPrompt(latestHighImpactNews, customSymbols);

  let nimRes: Response | null = null;
  let usedModel = primaryModel;
  let lastErrDetail = '';
  let lastTimedOut = false;
  let parsedResult: Record<string, unknown> | null = null;
  const nimDeadlineMs = Date.now() + TOTAL_NIM_BUDGET_MS;

  for (const model of candidateModels) {
    const remainingMs = nimDeadlineMs - Date.now();
    if (remainingMs < MIN_ATTEMPT_BUDGET_MS) {
      lastTimedOut = true;
      lastErrDetail = 'Market analysis request timed out. Please try again.';
      break;
    }

    usedModel = model;
    const requestBody = JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: promptText,
        },
      ],
      temperature: 0.1,
      max_tokens: customSymbols.length > 0 ? 2400 : 3500,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_object' },
    });

    const attemptTimeoutMs = Math.min(PER_MODEL_TIMEOUT_MS, remainingMs);
    let res: Response;
    try {
      res = await fetch(NVIDIA_NIM_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: requestBody,
        signal: AbortSignal.timeout(attemptTimeoutMs),
      });
    } catch (err) {
      lastTimedOut =
        err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      lastErrDetail =
        err instanceof Error ? err.message : 'Unable to reach NVIDIA NIM API.';
      continue;
    }

    if (res.ok) {
      nimRes = res;
      const data = (await res.json()) as {
        choices?: Array<{
          message?: { content?: string | null; reasoning_content?: string | null };
        }>;
      };
      const rawText =
        data.choices?.[0]?.message?.content?.trim() ||
        data.choices?.[0]?.message?.reasoning_content?.trim();
      if (rawText) {
        const extracted = extractJsonObject(rawText);
        if (extracted) {
          parsedResult = extracted;
          break;
        }
        lastErrDetail = 'NVIDIA NIM returned malformed JSON. Please retry.';
      } else {
        lastErrDetail = 'NVIDIA NIM did not return structured analysis data. Please try again.';
      }
      continue;
    }

    const errPayload = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
      detail?: string;
    };
    lastErrDetail =
      errPayload?.error?.message ||
      errPayload?.detail ||
      `NVIDIA NIM API returned HTTP ${res.status}.`;
    nimRes = res;

    if (res.status !== 404 && res.status !== 503 && res.status !== 429) {
      break;
    }
  }

  if (!nimRes || !nimRes.ok) {
    if (!nimRes && lastTimedOut) {
      return {
        status: 504,
        body: {
          error: 'Market analysis timed out while contacting the AI provider. Please retry.',
        },
      };
    }
    const status = nimRes?.status ?? 502;
    if (status === 429) {
      return {
        status: 429,
        body: {
          error:
            'NVIDIA NIM rate limit reached. Please wait a minute and try again.',
        },
      };
    }
    return {
      status: status >= 400 && status < 500 ? status : 502,
      body: {
        error:
          env.NODE_ENV === 'production'
            ? 'Market analysis service is temporarily unavailable. Please try again.'
            : lastErrDetail || `NVIDIA NIM API returned HTTP ${status}.`,
      },
    };
  }

  if (!parsedResult) {
    return {
      status: 502,
      body: { error: lastErrDetail || 'NVIDIA NIM returned malformed JSON. Please retry.' },
    };
  }

  if (customSymbols.length > 0) {
    return {
      status: 200,
      body: {
        ...parsedResult,
        customAnalysis: normalizeInstruments(parsedResult.customAnalysis),
        modelUsed: usedModel,
        latestHighImpactNews,
      },
    };
  }

  return {
    status: 200,
    body: {
      ...parsedResult,
      overallDirection: normalizeDirection(parsedResult.overallDirection),
      forexAnalysis: normalizeInstruments(parsedResult.forexAnalysis),
      commoditiesAnalysis: normalizeInstruments(parsedResult.commoditiesAnalysis),
      indicesAnalysis: normalizeInstruments(parsedResult.indicesAnalysis),
      riskFactors: Array.isArray(parsedResult.riskFactors)
        ? parsedResult.riskFactors.map(String)
        : [],
      modelUsed: usedModel,
      latestHighImpactNews,
    },
  };
}

export default async function handler(req: NodeLikeRequest, res: NodeLikeResponse): Promise<void> {
  const { originAllowed } = applyApiSecurityHeaders(req, res, process.env);

  if (!originAllowed) {
    res.statusCode = 403;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Origin not allowed.' }));
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }

  try {
    const body = (await readBoundedJsonBody(req, MAX_ANALYSIS_BODY_BYTES)) as MarketAnalysisRequest;
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    const result = await processAiMarketAnalysis(body, authHeader, process.env, getClientIp(req));

    res.statusCode = result.status;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(result.body));
  } catch (err) {
    const tooLarge = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE';
    res.statusCode = tooLarge ? 413 : 400;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: tooLarge ? 'Request payload exceeds maximum allowed size.' : 'Invalid request payload.',
      })
    );
  }
}