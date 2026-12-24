import {
  applyApiSecurityHeaders,
  checkRateLimit,
  getClientIp,
  readBoundedJsonBody,
  sanitizePromptToken,
  validateImageMagicBytes,
  verifyAuthenticatedUser,
  verifyProPlan,
  type NodeLikeRequest,
  type NodeLikeResponse,
} from './_lib/security.js';

export interface ScreenshotRequestImage {
  name?: string;
  mimeType: string;
  base64Data: string;
}

export interface ParseScreenshotRequestBody {
  images?: ScreenshotRequestImage[];
  timezone?: string;
  accountCurrency?: string;
}

interface HttpResult {
  status: number;
  body: Record<string, unknown>;
}

const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGES = 5;
const MAX_BASE64_BYTES = 5 * 1024 * 1024;
const MAX_SCREENSHOT_BODY_BYTES = 28 * 1024 * 1024;
const SCREENSHOT_RATE_LIMIT_MAX = 15;
const SCREENSHOT_RATE_LIMIT_WINDOW_MS = 60_000;

const NVIDIA_NIM_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';
const DEFAULT_NVIDIA_VISION_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const FALLBACK_NVIDIA_VISION_MODELS = [
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
];

const SCREENSHOT_JSON_SPEC = `{
  "reportedClosedPnl": number | null,
  "trades": [
    {
      "symbol": "XAUUSD",
      "side": "buy" | "sell",
      "volumeLots": 0.10,
      "entryPrice": number,
      "exitPrice": number,
      "openedAtRaw": "YYYY.MM.DD HH:MM:SS" | null,
      "closedAtRaw": "YYYY.MM.DD HH:MM:SS",
      "grossPnl": number,
      "commission": number,
      "swap": number,
      "fees": number,
      "stopLoss": number | null,
      "takeProfit": number | null,
      "positionId": "string" | null,
      "confidence": "high" | "medium" | "low",
      "uncertainFields": ["string"]
    }
  ],
  "transactions": [
    {
      "transactionType": "deposit" | "withdrawal" | "credit" | "fee" | "adjustment" | "other",
      "occurredAtRaw": "YYYY.MM.DD HH:MM:SS",
      "amount": number,
      "description": "string" | null,
      "externalReference": "string" | null
    }
  ],
  "warnings": ["string"]
}`;

function buildPrompt(timezone?: string, accountCurrency?: string): string {
  return [
    'You are an expert MetaTrader 5 (MT5) Mobile (iOS and Android) trade history OCR extractor.',
    'Analyze all uploaded MT5 mobile History screenshots and return structured JSON matching the schema.',
    '',
    'Rules:',
    '1. Extract every CLOSED trade row visible. Do NOT invent or guess rows that are not clearly visible.',
    '2. Users often upload overlapping scrolled screenshots. If the exact same trade appears in multiple screenshots, include it only ONCE.',
    '3. In MT5 mobile history rows: the top-left shows Symbol + side + volume (e.g. "XAUUSD, buy 0.10" or "EURUSD sell 1.00"), below it shows "entryPrice -> exitPrice", top-right shows Close Time, and bottom-right shows Profit/Loss (blue/green positive, red/negative with minus sign).',
    '4. If a row is collapsed and Open Time or Position ID is not visible, set openedAtRaw to null and positionId to null, and include "openedAtRaw" in uncertainFields if missing. Set commission/swap/fees to 0 when not shown.',
    '5. If a row is expanded (showing S/L, T/P, Open time, Swap, Commission, ID), extract all of those exact values.',
    '6. Put Balance entries (Balance / Deposit / Withdrawal / Credit) into transactions[], NEVER into trades[].',
    '7. If a top summary section shows total Profit, put that numeric value in reportedClosedPnl; otherwise null.',
    '8. Keep timestamps exactly as displayed in the screenshot (e.g. "2026.11.24 15:42:10" or "2026.11.24 15:42"); do not shift timezones.',
    '9. Return ONLY a valid JSON object matching this exact structure (no markdown fences or extra commentary):',
    SCREENSHOT_JSON_SPEC,
    timezone ? `Context: Report broker timezone selected by user is ${sanitizePromptToken(timezone, 48)}.` : '',
    accountCurrency ? `Context: Account currency is ${sanitizePromptToken(accountCurrency, 8).toUpperCase().replace(/[^A-Z]/g, '')}.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function stripDataUrlPrefix(raw: string): string {
  const commaIdx = raw.indexOf(',');
  if (raw.startsWith('data:') && commaIdx !== -1) {
    return raw.slice(commaIdx + 1).trim();
  }
  return raw.trim();
}

export async function processParseMt5Screenshot(
  body: ParseScreenshotRequestBody,
  authHeader: string | undefined,
  env: Record<string, string | undefined> = process.env,
  clientIp: string = 'unknown'
): Promise<HttpResult> {
  const authCheck = await verifyAuthenticatedUser(
    authHeader,
    env,
    'Sign in required to analyze MT5 screenshots.'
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
      `screenshot:${authCheck.userId}:${clientIp}`,
      SCREENSHOT_RATE_LIMIT_MAX,
      SCREENSHOT_RATE_LIMIT_WINDOW_MS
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

  const images = Array.isArray(body?.images) ? body.images : [];
  if (images.length === 0) {
    return { status: 400, body: { error: 'Provide at least one MT5 screenshot image.' } };
  }
  if (images.length > MAX_IMAGES) {
    return { status: 400, body: { error: `Maximum ${MAX_IMAGES} screenshots per batch.` } };
  }

  const imageParts: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
  for (const img of images) {
    if (!img || !ALLOWED_MIMES.has(img.mimeType)) {
      return {
        status: 400,
        body: { error: `Unsupported image type "${img?.mimeType ?? 'unknown'}". Use PNG, JPEG, or WebP.` },
      };
    }
    const cleanBase64 = stripDataUrlPrefix(String(img.base64Data || ''));
    if (!cleanBase64) {
      return { status: 400, body: { error: 'One of the uploaded screenshots is empty.' } };
    }
    if (cleanBase64.length > MAX_BASE64_BYTES) {
      return {
        status: 413,
        body: { error: `Screenshot "${sanitizePromptToken(img.name, 40) || 'image'}" is too large after compression.` },
      };
    }
    if (!validateImageMagicBytes(img.mimeType, cleanBase64)) {
      return {
        status: 400,
        body: { error: 'Invalid or corrupted image file content. Upload a valid PNG, JPEG, or WebP screenshot.' },
      };
    }
    imageParts.push({
      type: 'image_url',
      image_url: {
        url: `data:${img.mimeType};base64,${cleanBase64}`,
      },
    });
  }

  const primaryModel = (env.NVIDIA_VISION_MODEL || env.NVIDIA_MODEL || DEFAULT_NVIDIA_VISION_MODEL)
    .trim()
    .replace(/^["']|["']$/g, '');
  const candidateModels = Array.from(new Set([primaryModel, ...FALLBACK_NVIDIA_VISION_MODELS]));
  const promptText = buildPrompt(body.timezone, body.accountCurrency);

  let nimRes: Response | null = null;
  let usedModel = primaryModel;
  let lastErrDetail = '';

  for (const model of candidateModels) {
    usedModel = model;
    const requestBody = JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [...imageParts, { type: 'text', text: promptText }],
        },
      ],
      temperature: 0.1,
      max_tokens: 4096,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_object' },
    });

    let res: Response;
    try {
      res = await fetch(NVIDIA_NIM_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: requestBody,
        signal: AbortSignal.timeout(45_000),
      });
    } catch (err) {
      lastErrDetail =
        err instanceof Error ? err.message : 'Unable to reach NVIDIA NIM API.';
      continue;
    }

    if (res.ok) {
      nimRes = res;
      break;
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

    // Retry with fallback model only on model-not-found, overload, or quota exhaustion
    if (res.status !== 404 && res.status !== 503 && res.status !== 429) {
      break;
    }
  }

  if (!nimRes || !nimRes.ok) {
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
            ? 'Screenshot analysis service is temporarily unavailable. Please try again.'
            : lastErrDetail || `NVIDIA NIM API returned HTTP ${status}.`,
      },
    };
  }

  const data = (await nimRes.json()) as {
    choices?: Array<{
      message?: { content?: string | null; reasoning_content?: string | null };
    }>;
  };

  const rawText =
    data.choices?.[0]?.message?.content?.trim() ||
    data.choices?.[0]?.message?.reasoning_content?.trim();
  if (!rawText) {
    return {
      status: 502,
      body: { error: 'NVIDIA NIM did not return structured trade data. Try a clearer MT5 history screenshot.' },
    };
  }

  const cleanedJson = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
    return {
      status: 200,
      body: {
        ...parsed,
        modelUsed: usedModel,
      },
    };
  } catch {
    return {
      status: 502,
      body: { error: 'NVIDIA NIM returned malformed JSON. Please retry with a clearer screenshot.' },
    };
  }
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
    const body = (await readBoundedJsonBody(req, MAX_SCREENSHOT_BODY_BYTES)) as ParseScreenshotRequestBody;
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;
    const result = await processParseMt5Screenshot(body, authHeader, process.env, getClientIp(req));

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
