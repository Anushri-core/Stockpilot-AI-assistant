import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Bot,
  Database,
  RefreshCw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CurrencySymbol,
  MovementRecord,
  NavPage,
  Product,
} from '../types/inventory';
import { calculateFallbackInventoryInsights } from '../utils/inventoryInsightsFallback';

interface AiInsightSuggestion {
  productName: string;
  sku: string;
  currentStock: number;
  reorderLevel: number;
  suggestedOrderQty: number;
  urgency: string;
  reason: string;
}

interface AiInsightsPayload {
  summary: string;
  observations: string[];
  reorderSuggestions: AiInsightSuggestion[];
  generatedAt: string;
}

interface AiInsightsCardProps {
  products: Product[];
  movements: MovementRecord[];
  shopName: string;
  currencySymbol: CurrencySymbol;
  onQuickRestock: (productId: string) => void;
  onNavigate: (page: NavPage) => void;
}

function formatSafeErrorMessage(rawMessage?: string): string {
  if (!rawMessage) {
    return 'Gemini AI is temporarily unavailable due to high demand. Showing live metrics calculated directly from your Firestore inventory.';
  }
  const trimmed = rawMessage.trim();
  // Never expose raw JSON payloads from upstream API errors
  if (trimmed.startsWith('{') || trimmed.includes('"error"') || trimmed.includes('"status":"UNAVAILABLE"')) {
    return 'Gemini AI is temporarily experiencing high demand. Showing live metrics calculated directly from your Firestore inventory.';
  }
  return trimmed;
}

export function AiInsightsCard({
  products,
  movements,
  shopName,
  currencySymbol,
  onQuickRestock,
  onNavigate,
}: AiInsightsCardProps) {
  const [data, setData] = useState<AiInsightsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeRequestIdRef = useRef(0);

  const inventorySignature = useMemo(
    () =>
      JSON.stringify({
        p: products.map((p) => `${p.id}:${p.stock}:${p.reorderLevel}:${p.unitPrice}`),
        m: movements[0]?.id ?? 'none',
        c: movements.length,
        s: shopName,
        cur: currencySymbol,
      }),
    [products, movements, shopName, currencySymbol]
  );

  const fallbackInsights = useMemo(
    () =>
      products.length > 0
        ? calculateFallbackInventoryInsights(
            products,
            movements,
            shopName,
            currencySymbol
          )
        : null,
    [products, movements, shopName, currencySymbol]
  );

  const fetchInsights = useCallback(async () => {
    const requestId = ++activeRequestIdRef.current;

    if (products.length === 0) {
      setData(null);
      setError('Add at least one product to generate inventory insights.');
      setRetryStatus(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    setRetryStatus(null);

    const maxClientRetries = 2;
    for (let attempt = 0; attempt <= maxClientRetries; attempt++) {
      if (activeRequestIdRef.current !== requestId) return;

      try {
        const response = await fetch('/api/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inventory: {
              shopName,
              currencySymbol,
              products,
              movements,
            },
          }),
        });

        let result: (Partial<AiInsightsPayload> & {
          error?: string;
          retryable?: boolean;
          retriedOnServer?: boolean;
        }) = {};

        try {
          result = (await response.json()) as typeof result;
        } catch {
          result = {};
        }

        if (activeRequestIdRef.current !== requestId) return;

        if (response.ok && result.summary) {
          setData({
            summary: result.summary,
            observations: Array.isArray(result.observations)
              ? result.observations
              : [],
            reorderSuggestions: Array.isArray(result.reorderSuggestions)
              ? result.reorderSuggestions
              : [],
            generatedAt: result.generatedAt ?? new Date().toISOString(),
          });
          setError(null);
          setRetryStatus(null);
          setIsLoading(false);
          return;
        }

        const isTransientHttp =
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504 ||
          response.status === 429;
        const shouldRetryClient =
          attempt < maxClientRetries &&
          isTransientHttp &&
          result.retryable !== false &&
          !result.retriedOnServer;

        if (shouldRetryClient) {
          const delayMs = 800 * Math.pow(2, attempt);
          setRetryStatus(
            `AI model is busy — retrying automatically (${attempt + 1}/${maxClientRetries})...`
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }

        setError(formatSafeErrorMessage(result.error));
        setRetryStatus(null);
        setIsLoading(false);
        return;
      } catch {
        if (activeRequestIdRef.current !== requestId) return;
        if (attempt < maxClientRetries) {
          const delayMs = 800 * Math.pow(2, attempt);
          setRetryStatus(
            `Connection interrupted — retrying (${attempt + 1}/${maxClientRetries})...`
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        setError(
          'Unable to reach StockPilot AI right now. Showing live metrics calculated directly from your Firestore inventory.'
        );
        setRetryStatus(null);
        setIsLoading(false);
        return;
      }
    }
  }, [products, movements, shopName, currencySymbol]);

  useEffect(() => {
    void fetchInsights();
  }, [inventorySignature, fetchInsights]);

  const findProductBySku = (sku: string) =>
    products.find((p) => p.sku.toUpperCase() === sku.toUpperCase());

  const showFallback = Boolean(error && fallbackInsights);
  const activeSummary = showFallback
    ? fallbackInsights?.summary
    : data?.summary;
  const activeObservations = showFallback
    ? (fallbackInsights?.observations ?? [])
    : (data?.observations ?? []);
  const activeSuggestions = showFallback
    ? (fallbackInsights?.reorderSuggestions ?? [])
    : (data?.reorderSuggestions ?? []);
  const activeTimestamp = showFallback
    ? (fallbackInsights?.calculatedAt ?? new Date().toISOString())
    : (data?.generatedAt ?? new Date().toISOString());

  return (
    <section
      aria-labelledby="ai-insights-heading"
      className="relative rounded-2xl bg-[#1C2540] border border-[#303B5C] p-6 overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.28)]"
    >
      {/* Subtle dark ambient glow */}
      <div
        className="pointer-events-none absolute -top-20 right-10 w-64 h-64 rounded-full bg-[#986BFF]/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-20 left-10 w-56 h-56 rounded-full bg-[#477BFF]/12 blur-3xl"
        aria-hidden="true"
      />

      {/* Card Header */}
      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#303B5C]">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#477BFF] to-[#986BFF] text-white flex items-center justify-center shadow-[0_6px_18px_rgba(71,123,255,0.32)] shrink-0">
            {showFallback ? (
              <Database className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="ai-insights-heading"
                className="text-base font-bold tracking-tight text-[#F5F7FF]"
              >
                AI Inventory Insights
              </h2>
              {showFallback ? (
                <span className="text-xs font-semibold text-[#FFC66D]">
                  · Calculated from Live Firestore Data
                </span>
              ) : (
                <span className="text-xs font-semibold text-[#36C9E8]">
                  · AI-Generated Insights
                </span>
              )}
            </div>
            <p className="text-xs text-[#A7B1CC] mt-0.5">
              {showFallback
                ? 'Real-time stock alerts and reorder quantities calculated directly from your Firestore products and movements'
                : 'Live StockPilot AI observations and practical reorder suggestions generated from your actual products and transactions'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void fetchInsights()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#F5F7FF] bg-[#222D4A] hover:bg-[#2A3759] border border-[#303B5C] hover:border-[#986BFF]/60 rounded-xl transition-all disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#36C9E8] ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isLoading ? 'Analyzing...' : error ? 'Retry AI' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)] whitespace-nowrap"
          >
            <Bot className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask Assistant</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && !data && !showFallback && (
        <div
          aria-busy="true"
          aria-label="Generating AI inventory insights"
          className="relative mt-5 space-y-4"
        >
          {retryStatus && (
            <div className="rounded-xl bg-[#477BFF]/15 border border-[#477BFF]/35 px-4 py-2.5 text-xs font-medium text-[#9AC0FF] flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>{retryStatus}</span>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] p-4 space-y-2.5">
                <div className="h-3 w-36 rounded bg-[#303B5C]" />
                <div className="h-3.5 w-full rounded bg-[#303B5C]" />
                <div className="h-3.5 w-4/5 rounded bg-[#303B5C]" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-32 rounded bg-[#303B5C]" />
                <div className="h-3 w-full rounded bg-[#222D4A]" />
                <div className="h-3 w-5/6 rounded bg-[#222D4A]" />
              </div>
            </div>
            <div className="lg:col-span-6 space-y-3">
              <div className="h-3 w-44 rounded bg-[#303B5C]" />
              <div className="h-20 rounded-xl bg-[#222D4A] border border-[#303B5C]" />
              <div className="h-20 rounded-xl bg-[#222D4A] border border-[#303B5C]" />
            </div>
          </div>
        </div>
      )}

      {/* Graceful Unavailable Banner with Retry (never raw JSON) */}
      {error && (
        <div
          role="status"
          className="relative mt-5 rounded-xl bg-[#FFC66D]/12 border border-[#FFC66D]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm text-[#FFE0A6]"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="w-4 h-4 mt-0.5 shrink-0 text-[#FFC66D]"
              aria-hidden="true"
            />
            <div>
              <span className="font-medium">{error}</span>
              {showFallback && (
                <span className="block text-xs text-[#A7B1CC] mt-0.5">
                  Showing verified low-stock alerts, out-of-stock items, and reorder quantities from your live Firestore catalog below.
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void fetchInsights()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#101426] bg-[#FFC66D] hover:bg-[#FFD38A] disabled:opacity-60 rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isLoading ? 'Retrying...' : 'Retry AI Insights'}</span>
          </button>
        </div>
      )}

      {/* Populated Insights (Live Gemini AI or Verified Firestore Fallback) */}
      {(activeSummary && (!error || showFallback)) && (
        <div
          className={`relative mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start transition-opacity duration-200 ${
            isLoading ? 'opacity-65' : 'opacity-100'
          }`}
        >
          {/* Left: Executive Summary + Signals */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] p-4 shadow-[0_8px_22px_rgba(0,0,0,0.2)]">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold mb-1">
                <span className={showFallback ? 'text-[#FFC66D]' : 'text-[#36C9E8]'}>
                  {showFallback
                    ? 'Live Firestore Inventory Summary'
                    : 'AI-Generated Executive Summary'}
                </span>
                {isLoading && <span className="text-[#C0A2FF]">Updating...</span>}
              </div>
              <p className="text-sm text-[#F5F7FF] leading-relaxed">
                {activeSummary}
              </p>
            </div>

            {activeObservations.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-[#C0A2FF]">
                  Key Inventory Signals
                </div>
                <ul className="space-y-2">
                  {activeObservations.map((obs, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#F5F7FF] leading-relaxed"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#986BFF] mt-2 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{obs}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Right: Practical Reorder Suggestions */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F5F7FF]">
                {showFallback
                  ? 'Firestore-Calculated Reorder Priorities'
                  : 'AI Reorder Recommendations'}
              </span>
              <span className="font-mono text-[#A7B1CC]">
                Updated{' '}
                {new Date(activeTimestamp).toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            {activeSuggestions.length === 0 ? (
              <div className="rounded-xl bg-[#35C99A]/15 border border-[#35C99A]/35 p-4 text-xs font-medium text-[#5EEAD4]">
                All tracked products are above their reorder thresholds. No immediate restocking orders needed.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeSuggestions.slice(0, 4).map((item, idx) => {
                  const isCritical =
                    item.urgency === 'critical' || item.currentStock <= 0;
                  const matchedProduct = findProductBySku(item.sku);
                  return (
                    <div
                      key={`${item.sku}-${idx}`}
                      className={`rounded-xl p-3.5 border transition-all duration-200 flex items-center justify-between gap-3 ${
                        isCritical
                          ? 'bg-[#FF647C]/12 border-[#FF647C]/35 hover:border-[#FF647C]/65'
                          : 'bg-[#FFC66D]/10 border-[#FFC66D]/35 hover:border-[#FFC66D]/65'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isCritical ? (
                            <XCircle
                              className="w-3.5 h-3.5 text-[#FF647C] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="w-3.5 h-3.5 text-[#FFC66D] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="text-xs font-semibold text-[#F5F7FF] truncate">
                            {item.productName}
                          </span>
                          <span className="text-[11px] font-mono text-[#A7B1CC]">
                            {item.sku}
                          </span>
                        </div>
                        <p className="text-xs text-[#A7B1CC] mt-1 leading-snug">
                          Stock:{' '}
                          <strong
                            className={`font-mono tabular-nums ${
                              isCritical ? 'text-[#FF8599]' : 'text-[#FFC66D]'
                            }`}
                          >
                            {item.currentStock}
                          </strong>{' '}
                          (min {item.reorderLevel}) · Suggest{' '}
                          <strong className="font-mono tabular-nums text-[#35C99A]">
                            +{item.suggestedOrderQty} units
                          </strong>{' '}
                          — {item.reason}
                        </p>
                      </div>

                      {matchedProduct && (
                        <button
                          type="button"
                          onClick={() => onQuickRestock(matchedProduct.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-lg transition-all whitespace-nowrap shrink-0 shadow-sm"
                        >
                          <ArrowDownLeft
                            className="w-3 h-3"
                            aria-hidden="true"
                          />
                          <span>Restock</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
