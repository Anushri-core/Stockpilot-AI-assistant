import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface AssistantRequestBody {
  question?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  inventory?: {
    shopName?: string;
    currencySymbol?: string;
    products?: Array<{
      name: string;
      sku: string;
      category: string;
      stock: number;
      reorderLevel: number;
      unitPrice: number;
    }>;
    movements?: Array<{
      productName: string;
      sku: string;
      type: 'in' | 'out';
      quantity: number;
      previousStock: number;
      resultingStock: number;
      note: string;
      timestamp: string;
    }>;
  };
}

function extractErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const rec = err as Record<string, unknown>;
    if (typeof rec.status === 'number') return rec.status;
    if (typeof rec.code === 'number') return rec.code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  if (msg.includes('504') || msg.includes('DEADLINE_EXCEEDED')) return 504;
  if (msg.includes('502')) return 502;
  if (msg.includes('500') || msg.includes('INTERNAL')) return 500;
  return undefined;
}

function isTransientGeminiError(err: unknown): boolean {
  const status = extractErrorStatus(err);
  if (status === 503 || status === 429 || status === 500 || status === 502 || status === 504) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('temporarily') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('fetch failed')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 650
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err: unknown) {
      lastError = err;
      if (attempt >= maxRetries || !isTransientGeminiError(err)) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 200);
      const delayMs = baseDelayMs * Math.pow(2, attempt) + jitter;
      console.warn(
        `Gemini transient error (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delayMs}ms...`
      );
      await sleep(delayMs);
    }
  }
  throw lastError;
}

function sanitizeGeminiError(err: unknown): {
  httpStatus: number;
  error: string;
  code: string;
  retryable: boolean;
} {
  const status = extractErrorStatus(err);
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const upper = rawMessage.toUpperCase();

  if (
    status === 403 ||
    status === 400 ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('PERMISSION_DENIED')
  ) {
    return {
      httpStatus: status === 400 ? 400 : 403,
      error:
        'Gemini API key permission denied or invalid. Please check your key in the Settings > Secrets panel.',
      code: 'AUTH_ERROR',
      retryable: false,
    };
  }

  if (status === 429 || upper.includes('RESOURCE_EXHAUSTED')) {
    return {
      httpStatus: 429,
      error:
        'AI request limit temporarily reached due to high traffic. Please wait a moment and try again.',
      code: 'RATE_LIMITED',
      retryable: true,
    };
  }

  if (
    status === 503 ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('OVERLOADED')
  ) {
    return {
      httpStatus: 503,
      error:
        'Gemini AI is temporarily busy due to high demand. Please retry in a moment.',
      code: 'MODEL_UNAVAILABLE',
      retryable: true,
    };
  }

  if (isTransientGeminiError(err)) {
    return {
      httpStatus: 503,
      error:
        'StockPilot AI service is temporarily unreachable. Please retry in a moment.',
      code: 'SERVICE_TEMPORARILY_UNAVAILABLE',
      retryable: true,
    };
  }

  return {
    httpStatus: 500,
    error:
      'Unable to complete the AI request right now. Please try again shortly.',
    code: 'AI_ERROR',
    retryable: true,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'stockpilot-ai' });
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Please check your key in the Settings > Secrets panel.',
          code: 'MISSING_API_KEY',
          retryable: false,
        });
      }

      const body = (req.body ?? {}) as AssistantRequestBody;
      const question = (body.question ?? '').trim();
      if (!question) {
        return res.status(400).json({ error: 'Please enter a question.' });
      }

      const products = body.inventory?.products ?? [];
      const movements = (body.inventory?.movements ?? []).slice(0, 25);
      const shopName = body.inventory?.shopName || 'Campus Stationery Shop';
      const currencySymbol = body.inventory?.currencySymbol || '₹';
      const chatHistory = (body.history ?? []).slice(-8);

      const lowStockProducts = products.filter((p) => p.stock <= p.reorderLevel);
      const totalStockUnits = products.reduce((sum, p) => sum + p.stock, 0);
      const totalStockValue = products.reduce(
        (sum, p) => sum + p.stock * p.unitPrice,
        0
      );

      const inventoryContext = JSON.stringify(
        {
          shopName,
          currencySymbol,
          summary: {
            totalProducts: products.length,
            totalStockUnits,
            totalStockValue,
            lowStockCount: lowStockProducts.length,
          },
          products,
          recentMovements: movements,
        },
        null,
        2
      );

      const conversationHistoryText = chatHistory
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'LIVE INVENTORY SNAPSHOT (JSON):',
        inventoryContext,
        conversationHistoryText
          ? `\nRECENT CONVERSATION:\n${conversationHistoryText}`
          : '',
        `\nUSER QUESTION:\n${question}`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are StockPilot AI Assistant, an intelligent inventory advisor for "${shopName}" (a campus stationery store).
Answer questions clearly, concisely, and accurately using ONLY the provided LIVE INVENTORY SNAPSHOT.
Rules:
- Always cite exact product names, SKUs, current stock, reorder levels, and movement numbers from the JSON snapshot.
- Use "${currencySymbol}" when formatting prices or stock values.
- Highlight items where stock <= reorderLevel as needing restocking (distinguish out-of-stock at 0 from low-stock).
- Give actionable, beginner-friendly recommendations for shop owners and store assistants.
- Keep responses concise (under 180 words unless a detailed restock table/list is requested) and formatted with clean short paragraphs or bullet points.`,
          },
        })
      );

      const answer = response.text?.trim();
      if (!answer) {
        return res.status(502).json({
          error: 'The AI assistant returned an empty response. Please try again.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
          retriedOnServer: true,
        });
      }

      return res.json({ answer });
    } catch (err: unknown) {
      const rawMessage =
        err instanceof Error ? err.message : 'Unexpected server error.';
      console.error('StockPilot AI Assistant error:', rawMessage);
      const sanitized = sanitizeGeminiError(err);
      return res.status(sanitized.httpStatus).json({
        error: sanitized.error,
        code: sanitized.code,
        retryable: sanitized.retryable,
        retriedOnServer: true,
      });
    }
  });

  app.post('/api/insights', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Please check your key in the Settings > Secrets panel.',
          code: 'MISSING_API_KEY',
          retryable: false,
        });
      }

      const body = (req.body ?? {}) as AssistantRequestBody;
      const products = body.inventory?.products ?? [];
      const movements = (body.inventory?.movements ?? []).slice(0, 30);
      const shopName = body.inventory?.shopName || 'Campus Stationery Shop';
      const currencySymbol = body.inventory?.currencySymbol || '₹';

      if (products.length === 0) {
        return res.status(400).json({
          error: 'Add at least one product to generate AI inventory insights.',
          code: 'EMPTY_CATALOG',
          retryable: false,
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const snapshot = JSON.stringify(
        {
          shopName,
          currencySymbol,
          products,
          recentMovements: movements,
        },
        null,
        2
      );

      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Analyze this live campus stationery shop inventory and generate concise, actionable insights and practical reorder recommendations:\n\n${snapshot}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: `You are StockPilot AI, an inventory intelligence engine for "${shopName}".
Use ONLY the exact products, SKUs, stock quantities, reorder levels, prices (${currencySymbol}), and movement records provided in the JSON.
Never invent products, SKUs, or transactions.
For reorderSuggestions, prioritize items where stock <= reorderLevel (critical if stock === 0, warning if 0 < stock <= reorderLevel) and suggest practical whole-number restock quantities based on their reorder level and recent sales velocity.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description:
                    'One concise 1-2 sentence overview of current inventory health and stock velocity.',
                },
                observations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    '2 to 3 crisp, specific observations citing real product names, SKUs, and quantities.',
                },
                reorderSuggestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      productName: { type: Type.STRING },
                      sku: { type: Type.STRING },
                      currentStock: { type: Type.INTEGER },
                      reorderLevel: { type: Type.INTEGER },
                      suggestedOrderQty: { type: Type.INTEGER },
                      urgency: {
                        type: Type.STRING,
                        description: 'Either "critical" (stock == 0) or "warning" (low stock)',
                      },
                      reason: { type: Type.STRING },
                    },
                    required: [
                      'productName',
                      'sku',
                      'currentStock',
                      'reorderLevel',
                      'suggestedOrderQty',
                      'urgency',
                      'reason',
                    ],
                  },
                  description:
                    'Up to 4 practical reorder recommendations for products needing restocking.',
                },
              },
              required: ['summary', 'observations', 'reorderSuggestions'],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'AI insights returned an empty response. Please retry.',
          code: 'EMPTY_RESPONSE',
          retryable: true,
          retriedOnServer: true,
        });
      }

      let parsed: {
        summary: string;
        observations: string[];
        reorderSuggestions: Array<{
          productName: string;
          sku: string;
          currentStock: number;
          reorderLevel: number;
          suggestedOrderQty: number;
          urgency: string;
          reason: string;
        }>;
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        return res.status(502).json({
          error: 'AI insights received an unreadable response. Please retry.',
          code: 'INVALID_RESPONSE',
          retryable: true,
          retriedOnServer: true,
        });
      }

      return res.json({
        ...parsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const rawMessage =
        err instanceof Error ? err.message : 'Unexpected server error.';
      console.error('StockPilot AI Insights error:', rawMessage);
      const sanitized = sanitizeGeminiError(err);
      return res.status(sanitized.httpStatus).json({
        error: sanitized.error,
        code: sanitized.code,
        retryable: sanitized.retryable,
        retriedOnServer: true,
      });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StockPilot AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
