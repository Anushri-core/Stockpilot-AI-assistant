import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Package,
  Plus,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  CurrencySymbol,
  MovementRecord,
  NavPage,
  Product,
} from '../types/inventory';
import {
  formatCurrency,
  formatTimestamp,
  getStockStatus,
} from '../services/inventoryStorage';
import { MovementTypeIndicator } from '../components/StatusIndicator';
import { AiInsightsCard } from '../components/AiInsightsCard';
import { CategoryDistributionCharts } from '../components/CategoryDistributionCharts';
import {
  getCategoryMeta,
  ProductThumbnail,
} from '../components/ProductVisuals';

interface DashboardPageProps {
  products: Product[];
  movements: MovementRecord[];
  shopName: string;
  currencySymbol: CurrencySymbol;
  onNavigate: (page: NavPage) => void;
  onOpenAddProduct: () => void;
  onQuickRestock: (productId: string) => void;
}

export function DashboardPage({
  products,
  movements,
  shopName,
  currencySymbol,
  onNavigate,
  onOpenAddProduct,
  onQuickRestock,
}: DashboardPageProps) {
  const [hoveredSkuIdx, setHoveredSkuIdx] = useState<number | null>(null);

  const totalProducts = products.length;
  const totalAvailableStock = products.reduce((sum, p) => sum + p.stock, 0);
  const lowStockItems = useMemo(
    () =>
      products
        .filter((p) => getStockStatus(p) !== 'in-stock')
        .sort((a, b) => a.stock - b.stock),
    [products]
  );
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + p.stock * p.unitPrice,
    0
  );
  const recentMovements = movements.slice(0, 6);

  const productLookupBySku = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.sku.toUpperCase(), p);
    }
    return map;
  }, [products]);

  // Category inventory summary with distinct icons
  const categorySummaries = useMemo(() => {
    const map = new Map<
      string,
      { label: string; skuCount: number; units: number }
    >();
    for (const p of products) {
      const normalized = getCategoryMeta(p.category).normalizedLabel;
      const existing = map.get(normalized);
      if (existing) {
        existing.skuCount += 1;
        existing.units += p.stock;
      } else {
        map.set(normalized, {
          label: normalized,
          skuCount: 1,
          units: p.stock,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.units - a.units);
  }, [products]);

  // Analytics computed strictly from actual movement transactions
  const analytics = useMemo(() => {
    let stockInUnits = 0;
    let stockOutUnits = 0;
    let stockInTxCount = 0;
    let stockOutTxCount = 0;

    const perProductMap = new Map<
      string,
      {
        sku: string;
        productName: string;
        inQty: number;
        outQty: number;
        inTxCount: number;
        outTxCount: number;
        currentStock: number;
      }
    >();

    for (const m of movements) {
      if (m.type === 'in') {
        stockInUnits += m.quantity;
        stockInTxCount += 1;
      } else {
        stockOutUnits += m.quantity;
        stockOutTxCount += 1;
      }

      const existing = perProductMap.get(m.sku);
      const matchedProd = products.find((p) => p.sku === m.sku);
      if (existing) {
        if (m.type === 'in') {
          existing.inQty += m.quantity;
          existing.inTxCount += 1;
        } else {
          existing.outQty += m.quantity;
          existing.outTxCount += 1;
        }
      } else {
        perProductMap.set(m.sku, {
          sku: m.sku,
          productName: matchedProd?.name ?? m.productName,
          inQty: m.type === 'in' ? m.quantity : 0,
          outQty: m.type === 'out' ? m.quantity : 0,
          inTxCount: m.type === 'in' ? 1 : 0,
          outTxCount: m.type === 'out' ? 1 : 0,
          currentStock: matchedProd?.stock ?? m.resultingStock,
        });
      }
    }

    const groupedSeries = Array.from(perProductMap.values()).slice(0, 6);
    const maxBarValue = Math.max(
      4,
      ...groupedSeries.flatMap((g) => [g.inQty, g.outQty])
    );

    const totalMoved = stockInUnits + stockOutUnits;
    const inSharePct =
      totalMoved > 0 ? Math.round((stockInUnits / totalMoved) * 100) : 50;
    const outSharePct = totalMoved > 0 ? 100 - inSharePct : 50;

    return {
      stockInUnits,
      stockOutUnits,
      stockInTxCount,
      stockOutTxCount,
      netFlow: stockInUnits - stockOutUnits,
      inSharePct,
      outSharePct,
      groupedSeries,
      maxBarValue,
    };
  }, [movements, products]);

  return (
    <div className="space-y-6">
      {/* 4 Dark SaaS Statistic Cards */}
      <section
        aria-label="Inventory summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="group relative rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#477BFF]/70 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#477BFF] to-[#36C9E8]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#477BFF]/15 blur-2xl group-hover:bg-[#477BFF]/25 transition-colors"
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#A7B1CC]">
              Total Products
            </span>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#477BFF] to-[#36C9E8] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(71,123,255,0.35)] shrink-0">
              <Package className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="relative mt-3 text-3xl font-bold tracking-tight text-[#F5F7FF] tabular-nums">
            {totalProducts}
          </p>
          <p className="relative mt-1 text-xs text-[#A7B1CC]">
            Active catalog SKUs tracked
          </p>
        </div>

        <div className="group relative rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#986BFF]/70 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#986BFF] to-[#477BFF]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#986BFF]/15 blur-2xl group-hover:bg-[#986BFF]/25 transition-colors"
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#A7B1CC]">
              Available Stock
            </span>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#986BFF] to-[#477BFF] text-white flex items-center justify-center shadow-[0_4px_14px_rgba(152,107,255,0.35)] shrink-0">
              <Boxes className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="relative mt-3 text-3xl font-bold tracking-tight text-[#F5F7FF] tabular-nums">
            {totalAvailableStock}
          </p>
          <p className="relative mt-1 text-xs text-[#A7B1CC]">
            Total units ready on shelves
          </p>
        </div>

        <div
          className={`group relative rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.22)] ${
            lowStockItems.length > 0
              ? 'hover:border-[#FFC66D]/70'
              : 'hover:border-[#35C99A]/70'
          }`}
        >
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${
              lowStockItems.length > 0
                ? 'from-[#FFC66D] to-[#FF647C]'
                : 'from-[#35C99A] to-[#36C9E8]'
            }`}
            aria-hidden="true"
          />
          <div
            className={`pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full blur-2xl transition-colors ${
              lowStockItems.length > 0
                ? 'bg-[#FFC66D]/15 group-hover:bg-[#FFC66D]/25'
                : 'bg-[#35C99A]/15 group-hover:bg-[#35C99A]/25'
            }`}
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#A7B1CC]">
              Low Stock Alerts
            </span>
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                lowStockItems.length > 0
                  ? 'bg-gradient-to-br from-[#FFC66D] to-[#FF647C] text-[#101426] shadow-[0_4px_14px_rgba(255,198,109,0.3)]'
                  : 'bg-gradient-to-br from-[#35C99A] to-[#36C9E8] text-[#101426] shadow-[0_4px_14px_rgba(53,201,154,0.3)]'
              }`}
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="relative mt-3 text-3xl font-bold tracking-tight text-[#F5F7FF] tabular-nums">
            {lowStockItems.length}
          </p>
          <p className="relative mt-1 text-xs text-[#A7B1CC]">
            {lowStockItems.length === 0
              ? 'All items above reorder level'
              : `${outOfStockCount} out of stock · ${
                  lowStockItems.length - outOfStockCount
                } low`}
          </p>
        </div>

        <div className="group relative rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#35C99A]/70 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#35C99A] to-[#36C9E8]"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#35C99A]/15 blur-2xl group-hover:bg-[#35C99A]/25 transition-colors"
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-[#A7B1CC]">
              Total Stock Value
            </span>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#35C99A] to-[#36C9E8] text-[#101426] flex items-center justify-center shadow-[0_4px_14px_rgba(53,201,154,0.3)] shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <p className="relative mt-3 text-3xl font-bold tracking-tight text-[#F5F7FF] tabular-nums">
            {formatCurrency(totalInventoryValue, currencySymbol)}
          </p>
          <p className="relative mt-1 text-xs text-[#A7B1CC]">
            Estimated retail shelf valuation
          </p>
        </div>
      </section>

      {/* AI Inventory Insights Card */}
      <AiInsightsCard
        products={products}
        movements={movements}
        shopName={shopName}
        currencySymbol={currencySymbol}
        onQuickRestock={onQuickRestock}
        onNavigate={onNavigate}
      />

      {/* Inventory Analytics Section */}
      <section aria-labelledby="analytics-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-[#36C9E8]" aria-hidden="true" />
            <h2
              id="analytics-heading"
              className="text-lg font-bold tracking-tight text-[#F5F7FF]"
            >
              Inventory Analytics
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('movement')}
            className="text-xs font-semibold text-[#36C9E8] hover:text-[#F5F7FF] transition-colors whitespace-nowrap"
          >
            Record new movement →
          </button>
        </div>

        {/* Category Icons Summary Strip */}
        {categorySummaries.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {categorySummaries.map((cat) => {
              const meta = getCategoryMeta(cat.label);
              const Icon = meta.icon;
              return (
                <div
                  key={cat.label}
                  className="rounded-xl bg-[#1C2540] border border-[#303B5C] px-3.5 py-3 flex items-center gap-3 hover:border-[#477BFF]/60 hover:bg-[#222D4A] hover:-translate-y-0.5 transition-all shadow-sm"
                >
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${meta.iconBgClass}`}
                  >
                    <Icon
                      className={`w-4 h-4 ${meta.iconColorClass}`}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F7FF] truncate">
                      {cat.label}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#A7B1CC]">
                      {cat.skuCount} SKU{cat.skuCount === 1 ? '' : 's'} · {cat.units}u
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Recharts Category Inventory Distribution Charts */}
        <CategoryDistributionCharts
          products={products}
          currencySymbol={currencySymbol}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Grouped Stock In vs Stock Out Chart by SKU */}
          <div className="lg:col-span-7 rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 sm:p-6 flex flex-col justify-between shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F5F7FF]">
                  Stock Movement by Product
                </h3>
                <p className="text-xs text-[#A7B1CC] mt-0.5">
                  Separate Stock In vs. Stock Out units computed from logged transactions
                </p>
              </div>
              <div
                className="flex items-center gap-4 text-xs font-medium text-[#F5F7FF] shrink-0"
                aria-label="Chart legend"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-gradient-to-t from-[#35C99A] to-[#36C9E8]" />
                  <span>Stock In</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-gradient-to-t from-[#986BFF] to-[#477BFF]" />
                  <span>Stock Out</span>
                </span>
              </div>
            </div>

            {analytics.groupedSeries.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#A7B1CC]">
                Record stock-in or stock-out transactions to view movement analytics.
              </div>
            ) : (
              <div className="mt-5">
                <div className="text-[11px] font-medium text-[#A7B1CC] mb-1.5">
                  Units Moved
                </div>
                <div className="relative flex gap-3">
                  <div className="h-48 flex flex-col justify-between text-[11px] font-mono tabular-nums text-[#A7B1CC] py-1 select-none text-right min-w-[24px]">
                    <span>{analytics.maxBarValue}</span>
                    <span>{Math.round(analytics.maxBarValue / 2)}</span>
                    <span>0</span>
                  </div>

                  <div className="relative flex-1 h-48 border-b border-[#303B5C] flex items-end justify-around gap-2 px-1.5">
                    <div
                      className="pointer-events-none absolute inset-x-0 top-1 border-t border-dashed border-[#303B5C]/70"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[#303B5C]/70"
                      aria-hidden="true"
                    />

                    {analytics.groupedSeries.map((item, idx) => {
                      const inHeightPct =
                        item.inQty > 0
                          ? Math.max(
                              10,
                              Math.round(
                                (item.inQty / analytics.maxBarValue) * 100
                              )
                            )
                          : 0;
                      const outHeightPct =
                        item.outQty > 0
                          ? Math.max(
                              10,
                              Math.round(
                                (item.outQty / analytics.maxBarValue) * 100
                              )
                            )
                          : 0;
                      const isHovered = hoveredSkuIdx === idx;
                      const tooltipAlignment =
                        idx === 0
                          ? 'left-0'
                          : idx === analytics.groupedSeries.length - 1
                            ? 'right-0'
                            : 'left-1/2 -translate-x-1/2';

                      return (
                        <div
                          key={item.sku}
                          tabIndex={0}
                          onMouseEnter={() => setHoveredSkuIdx(idx)}
                          onMouseLeave={() => setHoveredSkuIdx(null)}
                          onFocus={() => setHoveredSkuIdx(idx)}
                          onBlur={() => setHoveredSkuIdx(null)}
                          aria-label={`${item.productName} (${item.sku}): Stock In ${item.inQty} units, Stock Out ${item.outQty} units, Current Stock ${item.currentStock}`}
                          className="relative flex-1 h-full flex items-end justify-center gap-1.5 sm:gap-2 pt-2 rounded-lg hover:bg-[#222D4A]/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#477BFF] transition-colors cursor-default"
                        >
                          {isHovered && (
                            <div
                              role="tooltip"
                              className={`absolute -top-20 ${tooltipAlignment} z-20 px-3.5 py-2.5 rounded-xl bg-[#101426] border border-[#303B5C] shadow-2xl text-xs text-[#F5F7FF] whitespace-nowrap pointer-events-none`}
                            >
                              <div className="font-semibold">
                                {item.productName}{' '}
                                <span className="font-mono text-[#36C9E8]">
                                  ({item.sku})
                                </span>
                              </div>
                              <div className="mt-1 flex items-center gap-3 font-mono tabular-nums text-[11px]">
                                <span className="text-[#35C99A]">
                                  In: +{item.inQty} ({item.inTxCount}x)
                                </span>
                                <span className="text-[#C0A2FF]">
                                  Out: -{item.outQty} ({item.outTxCount}x)
                                </span>
                                <span className="text-[#36C9E8]">
                                  Available: {item.currentStock}
                                </span>
                              </div>
                            </div>
                          )}

                          <div className="w-4 sm:w-5 h-full flex flex-col justify-end items-center">
                            {item.inQty > 0 && (
                              <span className="text-[11px] font-mono tabular-nums font-semibold text-[#35C99A] mb-0.5">
                                +{item.inQty}
                              </span>
                            )}
                            <div
                              style={{ height: `${inHeightPct}%` }}
                              className="w-full rounded-t-md bg-gradient-to-t from-[#35C99A] to-[#36C9E8] transition-all duration-200"
                            />
                          </div>

                          <div className="w-4 sm:w-5 h-full flex flex-col justify-end items-center">
                            {item.outQty > 0 && (
                              <span className="text-[11px] font-mono tabular-nums font-semibold text-[#C0A2FF] mb-0.5">
                                -{item.outQty}
                              </span>
                            )}
                            <div
                              style={{ height: `${outHeightPct}%` }}
                              className="w-full rounded-t-md bg-gradient-to-t from-[#986BFF] to-[#477BFF] transition-all duration-200"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2.5 pl-9 flex items-start justify-around gap-2">
                  {analytics.groupedSeries.map((item) => (
                    <div
                      key={item.sku}
                      className="flex-1 min-w-0 text-center"
                      title={`${item.productName} (${item.sku})`}
                    >
                      <div className="text-[11px] font-mono font-semibold text-[#F5F7FF] truncate">
                        {item.sku}
                      </div>
                      <div className="text-[11px] text-[#A7B1CC] truncate">
                        {item.productName}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Stock-In vs Stock-Out Comparison */}
          <div className="lg:col-span-5 rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 sm:p-6 flex flex-col justify-between shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
            <div>
              <h3 className="text-sm font-semibold text-[#F5F7FF]">
                Stock-In vs Stock-Out Summary
              </h3>
              <p className="text-xs text-[#A7B1CC] mt-0.5">
                Cumulative unit flow across {movements.length} logged transactions
              </p>

              <div className="mt-5 space-y-3.5">
                <div className="flex items-center justify-between rounded-xl bg-[#222D4A] border border-[#35C99A]/30 px-4 py-3.5 hover:border-[#35C99A]/65 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#35C99A]/20 border border-[#35C99A]/40 text-[#35C99A] flex items-center justify-center shrink-0">
                      <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#F5F7FF]">
                        Total Stock In
                      </div>
                      <div className="text-xs text-[#A7B1CC] tabular-nums">
                        {analytics.stockInTxCount} restock transactions
                      </div>
                    </div>
                  </div>
                  <div className="text-xl font-mono tabular-nums font-bold text-[#35C99A]">
                    +{analytics.stockInUnits}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#222D4A] border border-[#986BFF]/30 px-4 py-3.5 hover:border-[#986BFF]/65 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#986BFF]/20 border border-[#986BFF]/40 text-[#C0A2FF] flex items-center justify-center shrink-0">
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-[#F5F7FF]">
                        Total Stock Out
                      </div>
                      <div className="text-xs text-[#A7B1CC] tabular-nums">
                        {analytics.stockOutTxCount} sales transactions
                      </div>
                    </div>
                  </div>
                  <div className="text-xl font-mono tabular-nums font-bold text-[#C0A2FF]">
                    -{analytics.stockOutUnits}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#303B5C]">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[#A7B1CC]">Stock In / Stock Out Ratio</span>
                <span className="font-mono tabular-nums font-semibold text-[#F5F7FF]">
                  {analytics.inSharePct}% / {analytics.outSharePct}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#222D4A] overflow-hidden flex">
                <div
                  style={{ width: `${analytics.inSharePct}%` }}
                  className="bg-gradient-to-r from-[#35C99A] to-[#36C9E8] transition-all duration-300"
                />
                <div
                  style={{ width: `${analytics.outSharePct}%` }}
                  className="bg-gradient-to-r from-[#477BFF] to-[#986BFF] transition-all duration-300"
                />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-[#A7B1CC]">Net Inventory Flow</span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    analytics.netFlow >= 0 ? 'text-[#35C99A]' : 'text-[#FFC66D]'
                  }`}
                >
                  {analytics.netFlow >= 0
                    ? `+${analytics.netFlow}`
                    : analytics.netFlow}{' '}
                  units
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Low-Stock Alerts Section */}
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 sm:p-6 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#303B5C]">
            <div>
              <h3 className="text-base font-semibold text-[#F5F7FF]">
                Low-Stock & Out-of-Stock Alerts
              </h3>
              <p className="text-xs text-[#A7B1CC] mt-0.5">
                Products requiring restocking — amber indicators warn of low stock and red indicators mark out-of-stock items
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('low-stock')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FFC66D] hover:text-[#F5F7FF] transition-colors whitespace-nowrap"
            >
              <span>View all alerts ({lowStockItems.length})</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {lowStockItems.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-[#35C99A]">
                All stock levels healthy
              </p>
              <p className="text-xs text-[#A7B1CC] mt-1">
                Every product is above its reorder threshold.
              </p>
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Product</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {lowStockItems.slice(0, 6).map((item) => {
                const status = getStockStatus(item);
                const isOut = status === 'out-of-stock';
                const ratioPct =
                  item.reorderLevel > 0
                    ? Math.min(
                        100,
                        Math.round((item.stock / item.reorderLevel) * 100)
                      )
                    : 0;
                return (
                  <div
                    key={item.id}
                    className={`group rounded-xl border p-4 flex items-center justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 ${
                      isOut
                        ? 'bg-[#FF647C]/10 border-[#FF647C]/35 hover:border-[#FF647C]/65'
                        : 'bg-[#FFC66D]/10 border-[#FFC66D]/35 hover:border-[#FFC66D]/65'
                    }`}
                  >
                    <ProductThumbnail
                      name={item.name}
                      sku={item.sku}
                      category={item.category}
                      imageUrl={item.imageUrl}
                      size="sm"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F5F7FF] min-w-0">
                          {isOut ? (
                            <XCircle
                              className="w-4 h-4 text-[#FF647C] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="w-4 h-4 text-[#FFC66D] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{item.name}</span>
                          <span className="text-xs font-mono text-[#A7B1CC] shrink-0">
                            ({item.sku})
                          </span>
                        </span>

                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            isOut ? 'text-[#FF8599]' : 'text-[#FFC66D]'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : 'Low Stock'}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="text-[#A7B1CC] tabular-nums">
                          Available:{' '}
                          <strong
                            className={`font-mono ${
                              isOut ? 'text-[#FF8599]' : 'text-[#FFC66D]'
                            }`}
                          >
                            {item.stock}
                          </strong>
                        </span>
                        <span className="text-[#A7B1CC] tabular-nums">
                          Reorder Level:{' '}
                          <strong className="font-mono text-[#F5F7FF]">
                            {item.reorderLevel}
                          </strong>
                        </span>
                      </div>

                      <div className="mt-2 h-1.5 w-full rounded-full bg-[#222D4A] overflow-hidden">
                        <div
                          style={{ width: `${Math.max(4, ratioPct)}%` }}
                          className={`h-full rounded-full ${
                            isOut ? 'bg-[#FF647C]' : 'bg-[#FFC66D]'
                          }`}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onQuickRestock(item.id)}
                      className="px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-lg transition-all whitespace-nowrap shrink-0 shadow-sm"
                    >
                      Restock
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Recent Stock Activity Table */}
      <section className="rounded-2xl bg-[#1C2540] border border-[#303B5C] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#303B5C] bg-[#222D4A]/60">
          <div>
            <h2 className="text-base font-semibold text-[#F5F7FF]">
              Recent Stock Activity
            </h2>
            <p className="text-xs text-[#A7B1CC] mt-0.5">
              Latest restocks and counter sales logged in movement history
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#36C9E8] hover:text-[#F5F7FF] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View all history</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentMovements.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#F5F7FF]">
              No stock movements recorded yet
            </p>
            <p className="text-xs text-[#A7B1CC] mt-1">
              Record a stock-in or sale to see recent activity here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('movement')}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all"
            >
              Record First Movement
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#303B5C] bg-[#222D4A] text-xs font-semibold text-[#A7B1CC]">
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Qty</th>
                  <th className="py-3 px-4 text-right">Remaining</th>
                  <th className="py-3 px-6 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#303B5C]/70 text-sm">
                {recentMovements.map((mov) => {
                  const matchedProduct = productLookupBySku.get(
                    mov.sku.toUpperCase()
                  );
                  return (
                    <tr
                      key={mov.id}
                      className="group hover:bg-[#222D4A]/65 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <ProductThumbnail
                            name={mov.productName}
                            sku={mov.sku}
                            category={matchedProduct?.category}
                            imageUrl={matchedProduct?.imageUrl}
                            size="xs"
                          />
                          <div>
                            <div className="font-semibold text-[#F5F7FF]">
                              {mov.productName}
                            </div>
                            <div className="text-xs font-mono text-[#A7B1CC]">
                              {mov.sku}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <MovementTypeIndicator type={mov.type} />
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-bold ${
                          mov.type === 'in'
                            ? 'text-[#35C99A]'
                            : 'text-[#C0A2FF]'
                        }`}
                      >
                        {mov.type === 'in'
                          ? `+${mov.quantity}`
                          : `-${mov.quantity}`}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#F5F7FF]">
                        {mov.resultingStock}
                      </td>
                      <td className="py-3.5 px-6 text-right text-xs text-[#A7B1CC] whitespace-nowrap tabular-nums">
                        {formatTimestamp(mov.timestamp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
