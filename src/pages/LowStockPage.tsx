import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  CheckCircle2,
  PackagePlus,
} from 'lucide-react';
import { Product } from '../types/inventory';
import { getStockStatus } from '../services/inventoryStorage';
import { StockStatusIndicator } from '../components/StatusIndicator';
import { CategoryLabel, ProductThumbnail } from '../components/ProductVisuals';

interface LowStockPageProps {
  products: Product[];
  onRestockProduct: (productId: string) => void;
  onViewAllProducts: () => void;
}

type AlertFilter = 'all' | 'out-of-stock' | 'low-stock';

export function LowStockPage({
  products,
  onRestockProduct,
  onViewAllProducts,
}: LowStockPageProps) {
  const [filter, setFilter] = useState<AlertFilter>('all');

  const alertProducts = useMemo(() => {
    return products
      .filter((p) => getStockStatus(p) !== 'in-stock')
      .sort((a, b) => a.stock - b.stock);
  }, [products]);

  const outOfStockCount = useMemo(
    () => alertProducts.filter((p) => p.stock <= 0).length,
    [alertProducts]
  );

  const lowOnlyCount = alertProducts.length - outOfStockCount;

  const filteredAlerts = useMemo(() => {
    if (filter === 'all') return alertProducts;
    return alertProducts.filter((p) => getStockStatus(p) === filter);
  }, [alertProducts, filter]);

  return (
    <div className="space-y-6">
      {/* Header Summary & Filter */}
      <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFC66D] to-[#FF647C] text-[#101426] flex items-center justify-center shadow-[0_6px_16px_rgba(255,198,109,0.25)] shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F5F7FF]">
              Restock Watchlist
            </h2>
            <p className="text-xs text-[#A7B1CC] mt-0.5">
              Highlighting products at or below reorder threshold ({outOfStockCount} out of stock · {lowOnlyCount} low stock).
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl bg-[#222D4A] border border-[#303B5C] self-start sm:self-auto"
          role="group"
          aria-label="Filter alert severity"
        >
          {(
            [
              { value: 'all', label: `All (${alertProducts.length})` },
              { value: 'out-of-stock', label: `Out (${outOfStockCount})` },
              { value: 'low-stock', label: `Low (${lowOnlyCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilter(tab.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                filter === tab.value
                  ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] text-white font-semibold shadow-[0_4px_12px_rgba(71,123,255,0.28)]'
                  : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Warning-Colored Cards Grid with Product Photographs */}
      {alertProducts.length === 0 ? (
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-6 py-16 text-center shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <div className="w-12 h-12 rounded-2xl bg-[#35C99A]/15 border border-[#35C99A]/40 text-[#5EEAD4] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#F5F7FF]">
            No low-stock alerts right now
          </h3>
          <p className="mt-1 text-sm text-[#A7B1CC] max-w-md mx-auto">
            Every product in your campus shop has more stock than its reorder threshold.
          </p>
          <button
            type="button"
            onClick={onViewAllProducts}
            className="mt-5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_4px_14px_rgba(71,123,255,0.28)]"
          >
            Browse All Products
          </button>
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-6 py-12 text-center shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <p className="text-sm font-medium text-[#F5F7FF]">
            No products in this alert category
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_4px_14px_rgba(71,123,255,0.28)]"
          >
            Show All Alerts
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAlerts.map((item) => {
            const status = getStockStatus(item);
            const isOut = status === 'out-of-stock';
            const targetStock = Math.max(
              item.reorderLevel * 2,
              item.reorderLevel + 5
            );
            const suggestedOrder = Math.max(1, targetStock - item.stock);
            const pct =
              item.reorderLevel > 0
                ? Math.min(100, Math.round((item.stock / item.reorderLevel) * 100))
                : 0;

            return (
              <div
                key={item.id}
                className={`group relative rounded-2xl p-5 border transition-all duration-200 hover:-translate-y-0.5 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.22)] ${
                  isOut
                    ? 'bg-[#1C2540] bg-gradient-to-br from-[#FF647C]/12 via-[#1C2540] to-[#1C2540] border-[#FF647C]/40 hover:border-[#FF647C]/70'
                    : 'bg-[#1C2540] bg-gradient-to-br from-[#FFC66D]/12 via-[#1C2540] to-[#1C2540] border-[#FFC66D]/40 hover:border-[#FFC66D]/70'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <ProductThumbnail
                    name={item.name}
                    sku={item.sku}
                    category={item.category}
                    imageUrl={item.imageUrl}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-[#A7B1CC]">
                        {item.sku}
                      </span>
                      <StockStatusIndicator status={status} />
                    </div>
                    <h3 className="text-base font-semibold text-[#F5F7FF] mt-0.5 truncate">
                      {item.name}
                    </h3>
                    <div className="mt-1">
                      <CategoryLabel category={item.category} compact />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-2.5 py-2">
                    <div className="text-[11px] text-[#A7B1CC]">Available</div>
                    <div
                      className={`text-lg font-mono tabular-nums font-bold ${
                        isOut ? 'text-[#FF8599]' : 'text-[#FFC66D]'
                      }`}
                    >
                      {item.stock}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-2.5 py-2">
                    <div className="text-[11px] text-[#A7B1CC]">Reorder At</div>
                    <div className="text-lg font-mono tabular-nums font-bold text-[#F5F7FF]">
                      {item.reorderLevel}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#35C99A]/12 border border-[#35C99A]/35 px-2.5 py-2">
                    <div className="text-[11px] text-[#A7B1CC]">Suggested</div>
                    <div className="text-lg font-mono tabular-nums font-bold text-[#5EEAD4]">
                      +{suggestedOrder}
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px] text-[#A7B1CC] mb-1.5">
                    <span>Threshold Coverage</span>
                    <span className="font-mono font-semibold tabular-nums text-[#F5F7FF]">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#222D4A] border border-[#303B5C] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, pct)}%` }}
                      className={`h-full rounded-full ${
                        isOut ? 'bg-[#FF647C]' : 'bg-[#FFC66D]'
                      }`}
                    />
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#303B5C] flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#A7B1CC]">
                    Target: {targetStock} units
                  </span>
                  <button
                    type="button"
                    onClick={() => onRestockProduct(item.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_4px_14px_rgba(71,123,255,0.28)] whitespace-nowrap"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Restock Now</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {alertProducts.length > 0 && (
        <div className="rounded-2xl bg-[#477BFF]/10 border border-[#477BFF]/35 px-5 py-4 flex items-center gap-3 text-xs text-[#A7B1CC]">
          <PackagePlus
            className="w-4 h-4 text-[#36C9E8] shrink-0"
            aria-hidden="true"
          />
          <span>
            Click <strong className="text-[#F5F7FF]">Restock Now</strong> on any warning card above to jump directly to Stock Movement with Stock In pre-selected.
          </span>
        </div>
      )}
    </div>
  );
}
