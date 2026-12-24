import { describe, expect, it } from 'vitest';
import { parseMt5HtmlReport } from '../src/domain/mt5HtmlParser';
import { inspectCsvStructure, parseCsvWithMapping } from '../src/domain/mt5CsvParser';
import { parseMt5Timestamp } from '../src/domain/mt5Utils';
import { formatDateTime } from '../src/domain/formatters';
import { COMMON_TIMEZONES } from '../src/domain/validation';
import { SAMPLE_MT5_CSV, SAMPLE_MT5_HTML } from '../src/data/seedData';

describe('MT5 HTML and CSV parsers', () => {
  it('parses MT5 HTML Deals separately from Orders, groups partial exits, and captures balance deposits', () => {
    const report = parseMt5HtmlReport(SAMPLE_MT5_HTML, 'acc-1', 'UTC');

    expect(report.skippedCount).toBe(1);
    expect(report.transactions).toHaveLength(1);
    expect(report.transactions[0].transactionType).toBe('deposit');
    expect(report.transactions[0].amount).toBe(10000);

    expect(report.trades).toHaveLength(3);
    const xau = report.trades.find((t) => t.symbol === 'XAUUSD');
    expect(xau).toBeDefined();
    expect(xau?.executions).toHaveLength(3);
    expect(xau?.exitPrice).toBe(2685);
    expect(xau?.netPnl).toBe(204.8);
    expect(report.reportedClosedPnl).toBe(315.8);
    expect(report.parsedClosedPnl).toBe(315.8);
  });

  it('auto-detects CSV headers and parses decimal commas with custom mapping', () => {
    const preview = inspectCsvStructure(SAMPLE_MT5_CSV);
    expect(preview.suggestedMapping).not.toBeNull();
    const parsed = parseCsvWithMapping(SAMPLE_MT5_CSV, 'acc-1', preview.suggestedMapping!, 'UTC');
    expect(parsed.trades).toHaveLength(2);
    expect(parsed.trades[0].netPnl).toBe(255);

    const euroCsv = [
      'Date;Pair;Action;Lots;Rate;PnL;Comm;Pos',
      '2026.11.15 09:00:00;EURUSD;buy;0,50;1,08500;0,00;-2,50;777',
      '2026.11.15 10:30:00;EURUSD;sell;0,50;1,09000;250,00;-2,50;777',
    ].join('\n');

    const euroParsed = parseCsvWithMapping(
      euroCsv,
      'acc-1',
      {
        timestamp: 'Date',
        symbol: 'Pair',
        side: 'Action',
        volume: 'Lots',
        price: 'Rate',
        profit: 'PnL',
        commission: 'Comm',
        positionId: 'Pos',
        decimalSeparator: ',',
      },
      'UTC'
    );
    expect(euroParsed.trades).toHaveLength(1);
    expect(euroParsed.trades[0].volumeLots).toBe(0.5);
    expect(euroParsed.trades[0].netPnl).toBe(245);
  });

  it('parses MT5 Open XML (SpreadsheetML) reports including ss:Index sparse cells', () => {
    const sampleXml = `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Report">
    <Table>
      <Row><Cell><Data ss:Type="String">Deals</Data></Cell></Row>
      <Row>
        <Cell><Data ss:Type="String">Time</Data></Cell>
        <Cell><Data ss:Type="String">Deal</Data></Cell>
        <Cell><Data ss:Type="String">Symbol</Data></Cell>
        <Cell><Data ss:Type="String">Type</Data></Cell>
        <Cell><Data ss:Type="String">Direction</Data></Cell>
        <Cell><Data ss:Type="String">Volume</Data></Cell>
        <Cell><Data ss:Type="String">Price</Data></Cell>
        <Cell><Data ss:Type="String">Order</Data></Cell>
        <Cell><Data ss:Type="String">Commission</Data></Cell>
        <Cell><Data ss:Type="String">Fee</Data></Cell>
        <Cell><Data ss:Type="String">Swap</Data></Cell>
        <Cell><Data ss:Type="String">Profit</Data></Cell>
        <Cell><Data ss:Type="String">Comment</Data></Cell>
      </Row>
      <Row>
        <Cell><Data ss:Type="String">2026.12.01 09:47:15</Data></Cell>
        <Cell><Data ss:Type="Number">8001</Data></Cell>
        <Cell ss:Index="4"><Data ss:Type="String">balance</Data></Cell>
        <Cell ss:Index="12"><Data ss:Type="Number">5000.00</Data></Cell>
        <Cell><Data ss:Type="String">Deposit</Data></Cell>
      </Row>
      <Row>
        <Cell><Data ss:Type="String">2026.12.01 16:30:30</Data></Cell>
        <Cell><Data ss:Type="Number">8002</Data></Cell>
        <Cell><Data ss:Type="String">XAUUSD</Data></Cell>
        <Cell><Data ss:Type="String">buy</Data></Cell>
        <Cell><Data ss:Type="String">in</Data></Cell>
        <Cell><Data ss:Type="Number">0.10</Data></Cell>
        <Cell><Data ss:Type="Number">50806</Data></Cell>
        <Cell><Data ss:Type="Number">7001</Data></Cell>
        <Cell><Data ss:Type="Number">-0.70</Data></Cell>
        <Cell><Data ss:Type="Number">0</Data></Cell>
        <Cell><Data ss:Type="Number">0</Data></Cell>
        <Cell><Data ss:Type="Number">0</Data></Cell>
        <Cell><Data ss:Type="String">#4401</Data></Cell>
      </Row>
      <Row>
        <Cell><Data ss:Type="String">2026.12.01 19:20:26</Data></Cell>
        <Cell><Data ss:Type="Number">8003</Data></Cell>
        <Cell><Data ss:Type="String">XAUUSD</Data></Cell>
        <Cell><Data ss:Type="String">sell</Data></Cell>
        <Cell><Data ss:Type="String">out</Data></Cell>
        <Cell><Data ss:Type="Number">0.10</Data></Cell>
        <Cell><Data ss:Type="Number">50941</Data></Cell>
        <Cell><Data ss:Type="Number">7002</Data></Cell>
        <Cell><Data ss:Type="Number">-0.70</Data></Cell>
        <Cell><Data ss:Type="Number">0</Data></Cell>
        <Cell><Data ss:Type="Number">0</Data></Cell>
        <Cell><Data ss:Type="Number">135.00</Data></Cell>
        <Cell><Data ss:Type="String">#4401</Data></Cell>
      </Row>
    </Table>
  </Worksheet>
</Workbook>`;

    const report = parseMt5HtmlReport(sampleXml, 'acc-1', 'UTC');
    expect(report.parserName).toBe('Mt5XmlReportAdapter');
    expect(report.transactions).toHaveLength(1);
    expect(report.transactions[0].amount).toBe(5000);
    expect(report.trades).toHaveLength(1);
    expect(report.trades[0].symbol).toBe('XAUUSD');
    expect(report.trades[0].netPnl).toBe(133.6);
  });

  it('supports Asia/Kolkata (IST, UTC+05:30) in COMMON_TIMEZONES and timestamp conversion', () => {
    expect(COMMON_TIMEZONES).toContain('Asia/Kolkata');
    const utcIso = parseMt5Timestamp('2026.12.01 15:30:00', 'Asia/Kolkata');
    expect(utcIso).toBe('2026-12-01T10:00:00.000Z');
    expect(formatDateTime(utcIso!, 'Asia/Kolkata')).toBe('Dec 1, 2026 15:30');
  });
});
