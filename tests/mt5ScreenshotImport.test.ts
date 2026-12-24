import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDatabaseForTests } from '../src/data/storage';
import { signUpUser } from '../src/data/authData';
import { createAccount } from '../src/data/accountData';
import { createManualTrade, listTrades } from '../src/data/tradeData';
import {
  confirmImportBatch,
  createAndAnalyzeScreenshotImportBatch,
  toggleStagedTradeSkip,
  updateStagedTradeCandidate,
} from '../src/data/importData';
import { parseMt5ScreenshotResult } from '../src/domain/mt5ScreenshotParser';
import { markImportDuplicates } from '../src/domain/importPipeline';
import { processParseMt5Screenshot } from '../api/parse-mt5-screenshot';

describe('MT5 mobile screenshot AI parser and deduplication', () => {
  beforeEach(() => {
    resetDatabaseForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses collapsed and expanded mobile rows plus balance events with timezone conversion', () => {
    const parsed = parseMt5ScreenshotResult(
      {
        reportedClosedPnl: 235.5,
        trades: [
          {
            symbol: 'xauusd',
            side: 'buy',
            volumeLots: 0.1,
            entryPrice: 2650.5,
            exitPrice: 2670.5,
            openedAtRaw: null,
            closedAtRaw: '2026.11.24 14:30',
            grossPnl: 200,
            commission: 0,
            swap: 0,
            fees: 0,
            positionId: null,
            confidence: 'high',
            uncertainFields: ['openedAtRaw'],
          },
          {
            symbol: 'EURUSD',
            side: 'sell',
            volumeLots: 0.5,
            entryPrice: 1.085,
            exitPrice: 1.084,
            openedAtRaw: '2026.11.24 09:00:00',
            closedAtRaw: '2026.11.24 10:15:30',
            grossPnl: 50,
            commission: -4.5,
            swap: -10,
            fees: 0,
            positionId: '#998877',
            confidence: 'low',
            uncertainFields: ['exitPrice'],
          },
        ],
        transactions: [
          {
            transactionType: 'deposit',
            occurredAtRaw: '2026.11.24 08:00',
            amount: 1000,
            description: 'Deposit',
          },
        ],
        warnings: [],
        modelUsed: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      },
      'acc-1',
      'UTC'
    );

    expect(parsed.trades).toHaveLength(2);
    expect(parsed.trades[0].symbol).toBe('XAUUSD');
    expect(parsed.trades[0].openedAt).toBe(parsed.trades[0].closedAt);
    expect(parsed.trades[0].rowStatus).toBe('valid');
    expect(parsed.trades[1].externalPositionId).toBe('998877');
    expect(parsed.trades[1].netPnl).toBe(35.5);
    expect(parsed.trades[1].rowStatus).toBe('warning');
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.transactions[0].amount).toBe(1000);
    expect(parsed.reportedClosedPnl).toBe(235.5);
  });

  it('deduplicates overlapping screenshots and matches existing trades even without seconds or position ID', () => {
    const session = signUpUser('mobile@example.com', 'password123');
    const acc = createAccount(session.user.id, {
      name: 'MT5 Mobile',
      accountType: 'personal',
      startingBalance: 5000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });

    // Existing trade with exact seconds (e.g., from an earlier import or manual entry)
    createManualTrade(session.user.id, {
      accountId: acc.id,
      symbol: 'XAUUSD',
      side: 'buy',
      openedAt: '2026-11-24T14:00:00Z',
      closedAt: '2026-11-24T14:30:42Z',
      entryPrice: 2650.5,
      exitPrice: 2670.5,
      volumeLots: 0.1,
      grossPnl: 200,
    });

    const parsed = parseMt5ScreenshotResult(
      {
        reportedClosedPnl: 250,
        trades: [
          // Duplicate of existing trade (mobile screenshot lacks seconds)
          {
            symbol: 'XAUUSD',
            side: 'buy',
            volumeLots: 0.1,
            entryPrice: 2650.5,
            exitPrice: 2670.5,
            openedAtRaw: null,
            closedAtRaw: '2026.11.24 14:30',
            grossPnl: 200,
            commission: 0,
            swap: 0,
            fees: 0,
            positionId: null,
            confidence: 'high',
            uncertainFields: ['openedAtRaw'],
          },
          // Original trade #1
          {
            symbol: 'EURUSD',
            side: 'sell',
            volumeLots: 0.2,
            entryPrice: 1.09,
            exitPrice: 1.0875,
            openedAtRaw: null,
            closedAtRaw: '2026.11.24 16:05',
            grossPnl: 50,
            commission: 0,
            swap: 0,
            fees: 0,
            positionId: null,
            confidence: 'high',
            uncertainFields: ['openedAtRaw'],
          },
          // Duplicate of Original trade #1 from overlapping second screenshot
          {
            symbol: 'EURUSD',
            side: 'sell',
            volumeLots: 0.2,
            entryPrice: 1.09,
            exitPrice: 1.0875,
            openedAtRaw: null,
            closedAtRaw: '2026.11.24 16:05',
            grossPnl: 50,
            commission: 0,
            swap: 0,
            fees: 0,
            positionId: null,
            confidence: 'high',
            uncertainFields: ['openedAtRaw'],
          },
        ],
        transactions: [],
        warnings: [],
      },
      acc.id,
      'UTC'
    );

    const existing = listTrades(session.user.id, { accountId: acc.id });
    const dedup = markImportDuplicates(acc.id, parsed.trades, parsed.transactions, existing, [], []);
    expect(dedup.duplicateCount).toBe(2);
    expect(dedup.trades.map((t) => t.rowStatus)).toEqual(['duplicate', 'valid', 'duplicate']);
  });

  it('runs end-to-end screenshot batch creation, row skip/edit, and commits only originals', async () => {
    const session = signUpUser('e2e@example.com', 'password123');
    const acc = createAccount(session.user.id, {
      name: 'Funded 50K',
      accountType: 'funded',
      startingBalance: 50000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });

    createManualTrade(session.user.id, {
      accountId: acc.id,
      symbol: 'GBPUSD',
      side: 'buy',
      openedAt: '2026-11-25T10:00:00Z',
      closedAt: '2026-11-25T10:20:15Z',
      entryPrice: 1.26,
      exitPrice: 1.262,
      volumeLots: 1,
      grossPnl: 200,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          reportedClosedPnl: 320,
          trades: [
            {
              symbol: 'GBPUSD',
              side: 'buy',
              volumeLots: 1,
              entryPrice: 1.26,
              exitPrice: 1.262,
              openedAtRaw: null,
              closedAtRaw: '2026.11.25 10:20',
              grossPnl: 200,
              commission: 0,
              swap: 0,
              fees: 0,
              confidence: 'high',
              uncertainFields: [],
            },
            {
              symbol: 'US30',
              side: 'sell',
              volumeLots: 0.5,
              entryPrice: 44500,
              exitPrice: 44400,
              openedAtRaw: null,
              closedAtRaw: '2026.11.25 15:10',
              grossPnl: 50,
              commission: 0,
              swap: 0,
              fees: 0,
              confidence: 'low',
              uncertainFields: ['grossPnl'],
            },
            {
              symbol: 'EURJPY',
              side: 'buy',
              volumeLots: 0.3,
              entryPrice: 162.1,
              exitPrice: 162.3,
              openedAtRaw: null,
              closedAtRaw: '2026.11.25 16:00',
              grossPnl: 70,
              commission: 0,
              swap: 0,
              fees: 0,
              confidence: 'high',
              uncertainFields: [],
            },
          ],
          transactions: [],
          warnings: [],
          modelUsed: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const fakeFile = new File([new Uint8Array([137, 80, 78, 71])], 'mt5-history.png', {
      type: 'image/png',
    });
    // Polyfill FileReader for Node vitest environment
    Object.defineProperty(globalThis, 'FileReader', {
      value: class {
        result: string | null = null;
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        readAsDataURL() {
          this.result = 'data:image/png;base64,iVBORw0KGgo=';
          this.onload?.();
        }
      },
      configurable: true,
    });

    const batch = await createAndAnalyzeScreenshotImportBatch(
      session.user.id,
      acc.id,
      [fakeFile],
      'UTC'
    );
    expect(batch.sourceType).toBe('mt5_screenshot');
    expect(batch.storagePath).toBe('');
    expect(batch.rawFileText).toBe('');
    expect(batch.duplicateCount).toBe(1);
    expect(batch.validTradeCount).toBe(2);

    // Fix US30 OCR PnL and skip EURJPY
    const afterEdit = updateStagedTradeCandidate(session.user.id, batch.id, batch.stagedTrades[1].tempId, {
      symbol: 'US30',
      side: 'sell',
      volumeLots: 0.5,
      entryPrice: 44500,
      exitPrice: 44400,
      grossPnl: 120,
    });
    expect(afterEdit.stagedTrades[1].netPnl).toBe(120);

    const afterSkip = toggleStagedTradeSkip(session.user.id, batch.id, batch.stagedTrades[2].tempId);
    expect(afterSkip.validTradeCount).toBe(1);

    const committed = await confirmImportBatch(session.user.id, batch.id);
    expect(committed.status).toBe('completed');
    expect(committed.importedCount).toBe(1);

    const tradesAfter = listTrades(session.user.id, { accountId: acc.id });
    expect(tradesAfter).toHaveLength(2);
    expect(tradesAfter.some((t) => t.symbol === 'US30' && t.netPnl === 120)).toBe(true);
    expect(tradesAfter.some((t) => t.symbol === 'EURJPY')).toBe(false);
  });

  it('validates backend NVIDIA NIM API configuration and maps 429 rate limits cleanly', async () => {
    const validPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const missingKey = await processParseMt5Screenshot(
      { images: [{ mimeType: 'image/png', base64Data: validPngBase64 }] },
      undefined,
      {}
    );
    expect(missingKey.status).toBe(503);

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Quota exceeded' } }), { status: 429 })
    );
    const rateLimited = await processParseMt5Screenshot(
      { images: [{ mimeType: 'image/png', base64Data: validPngBase64 }] },
      undefined,
      { NVIDIA_API_KEY: 'test-key' }
    );
    expect(rateLimited.status).toBe(429);
    expect(String(rateLimited.body.error)).toMatch(/rate limit/i);

    vi.restoreAllMocks();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: 'Overloaded' } }), { status: 503 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reportedClosedPnl: null,
                    trades: [],
                    transactions: [],
                    warnings: [],
                  }),
                },
              },
            ],
          }),
          { status: 200 }
        )
      );

    const fallbackOk = await processParseMt5Screenshot(
      { images: [{ mimeType: 'image/png', base64Data: validPngBase64 }] },
      undefined,
      { NVIDIA_API_KEY: 'test-key', NVIDIA_MODEL: 'nvidia/nemotron-3.5-super-vl-120b-a12b' }
    );
    expect(fallbackOk.status).toBe(200);
    expect(fallbackOk.body.modelUsed).toBe('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
