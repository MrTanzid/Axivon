import { z } from 'zod';

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD'] as const;

export const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Athens',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Dhaka',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const;

export const EMOTION_OPTIONS = [
  'Calm',
  'Focused',
  'Confident',
  'Hesitant',
  'Anxious',
  'FOMO',
  'Impatient',
  'Frustrated',
  'Disciplined',
  'Relieved',
] as const;

export const accountProfileSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(80),
  brokerName: z.string().trim().max(80).nullable().optional(),
  accountType: z.enum(['personal', 'challenge', 'funded', 'demo', 'other']),
  accountSize: z.number().positive('Account size must be positive').nullable().optional(),
  startingBalance: z.number().min(0, 'Starting balance cannot be negative'),
  profitTarget: z.number().positive('TP target % must be positive').nullable().optional(),
  dailyDrawdown: z
    .number()
    .positive('Daily drawdown % must be positive')
    .max(100, 'Daily drawdown % cannot exceed 100%')
    .nullable()
    .optional(),
  maxDrawdown: z
    .number()
    .positive('Max drawdown % must be positive')
    .max(100, 'Max drawdown % cannot exceed 100%')
    .nullable()
    .optional(),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, 'Select a 3-letter ISO currency'),
  timezone: z.string().trim().min(1, 'Timezone is required'),
  colorKey: z.string().trim().min(1),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const manualTradeSchema = z
  .object({
    accountId: z.string().min(1, 'Select an account profile'),
    symbol: z.string().trim().min(1, 'Symbol is required').max(24),
    side: z.enum(['buy', 'sell']),
    openedAt: z.string().min(1, 'Entry date and time are required'),
    closedAt: z.string().min(1, 'Exit date and time are required'),
    entryPrice: z.number().positive('Entry price must be positive'),
    exitPrice: z.number().positive('Exit price must be positive'),
    volumeLots: z.number().positive('Volume must be greater than zero'),
    stopLoss: z.number().positive('Stop loss must be positive').nullable().optional(),
    takeProfit: z.number().positive('Take profit must be positive').nullable().optional(),
    grossPnl: z.number().finite('Gross P&L must be a valid number'),
    commission: z.number().finite().default(0),
    swap: z.number().finite().default(0),
    fees: z.number().finite().default(0),
    plannedRiskAmount: z
      .number()
      .positive('Planned risk must be greater than zero')
      .nullable()
      .optional(),
    strategyId: z.string().nullable().optional(),
    preTradeEmotion: z.string().nullable().optional(),
    postTradeEmotion: z.string().nullable().optional(),
    disciplineScore: z.number().int().min(1).max(5).nullable().optional(),
    sessionLabel: z.string().max(40).nullable().optional(),
    notes: z.string().max(4000).nullable().optional(),
    tagIds: z.array(z.string()).default([]),
  })
  .refine((data) => new Date(data.closedAt).getTime() >= new Date(data.openedAt).getTime(), {
    message: 'Exit time cannot be earlier than entry time',
    path: ['closedAt'],
  });

export const strategySchema = z.object({
  name: z.string().trim().min(1, 'Strategy name is required').max(80),
  description: z.string().trim().max(600).nullable().optional(),
  entryRules: z.string().trim().max(1500).nullable().optional(),
  exitRules: z.string().trim().max(1500).nullable().optional(),
  colorKey: z.string().min(1),
});

export const journalEntrySchema = z.object({
  accountId: z.string().nullable(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid date required'),
  mood: z.string().nullable().optional(),
  disciplineScore: z.number().int().min(1).max(5).nullable().optional(),
  content: z.string().trim().min(1, 'Write your reflection before saving').max(8000),
});

export function validateImportFile(file: { name: string; size: number }): string | null {
  const lower = file.name.toLowerCase();
  const isHtml = lower.endsWith('.html') || lower.endsWith('.htm');
  const isXml = lower.endsWith('.xml');
  const isCsv = lower.endsWith('.csv');
  if (!isHtml && !isXml && !isCsv) {
    return 'Unsupported file type. Upload an MT5 .html/.htm/.xml report or a .csv export.';
  }
  if (file.size <= 0) {
    return 'The selected file is empty.';
  }
  if (file.size > 15 * 1024 * 1024) {
    return 'File exceeds the 15 MB limit.';
  }
  return null;
}

const ALLOWED_IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp'];
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export function isImageImportFile(file: { name: string; type?: string }): boolean {
  const lower = file.name.toLowerCase();
  return (
    (file.type ? ALLOWED_IMAGE_MIMES.has(file.type) : false) ||
    ALLOWED_IMAGE_EXTS.some((ext) => lower.endsWith(ext))
  );
}

export function validateScreenshotFiles(
  files: Array<{ name: string; type: string; size: number }>
): string | null {
  if (files.length === 0) {
    return 'Select at least one MT5 mobile screenshot.';
  }
  if (files.length > 5) {
    return 'Upload up to 5 screenshots per import batch.';
  }
  for (const file of files) {
    if (!isImageImportFile(file)) {
      return `Unsupported image "${file.name}". Upload PNG, JPEG, or WebP screenshots.`;
    }
    if (file.size <= 0) {
      return `Screenshot "${file.name}" is empty.`;
    }
    if (file.size > 8 * 1024 * 1024) {
      return `Screenshot "${file.name}" exceeds the 8 MB limit.`;
    }
  }
  return null;
}
