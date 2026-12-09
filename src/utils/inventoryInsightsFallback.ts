import {
  CurrencySymbol,
  MovementRecord,
  Product,
} from '../types/inventory';
import { formatCurrency } from '../services/inventoryStorage';

export interface FallbackReorderSuggestion {
  productName: string;
  sku: string;
  currentStock: number;
  reorderLevel: number;
  suggestedOrderQty: number;
  urgency: 'critical' | 'warning';
  reason: string;
}

export interface FallbackInventoryInsights {
  summary: string;
  observations: string[];
  reorderSuggestions: FallbackReorderSuggestion[];
  calculatedAt: string;
}

export function calculateFallbackInventoryInsights(
  products: Product[],
  movements: MovementRecord[],
  shopName: string,
  currencySymbol: CurrencySymbol
): FallbackInventoryInsights {
  const outOfStock = products.filter((p) => p.stock <= 0);
  const lowStockOnly = products.filter(
    (p) => p.stock > 0 && p.stock <= p.reorderLevel
  );
  const healthyItems = products.filter((p) => p.stock > p.reorderLevel);

  const totalUnits = products.reduce((sum, p) => sum + p.stock, 0);
  const totalValue = products.reduce(
    (sum, p) => sum + p.stock * p.unitPrice,
    0
  );

  const stockInUnits = movements
    .filter((m) => m.type === 'in')
    .reduce((sum, m) => sum + m.quantity, 0);
  const stockOutUnits = movements
    .filter((m) => m.type === 'out')
    .reduce((sum, m) => sum + m.quantity, 0);

  const outByProductId = new Map<string, number>();
  const outBySku = new Map<string, number>();
  for (const m of movements) {
    if (m.type !== 'out') continue;
    outByProductId.set(m.productId, (outByProductId.get(m.productId) ?? 0) + m.quantity);
    const skuKey = m.sku.toUpperCase();
    outBySku.set(skuKey, (outBySku.get(skuKey) ?? 0) + m.quantity);
  }

  const attentionCount = outOfStock.length + lowStockOnly.length;
  const summary =
    attentionCount > 0
      ? `${shopName} currently tracks ${products.length} products (${totalUnits} total units valued at ${formatCurrency(totalValue, currencySymbol)}). ${outOfStock.length} item${outOfStock.length === 1 ? ' is' : 's are'} out of stock and ${lowStockOnly.length} item${lowStockOnly.length === 1 ? ' is' : 's are'} at or below reorder thresholds.`
      : `${shopName} tracks ${products.length} products (${totalUnits} total units valued at ${formatCurrency(totalValue, currencySymbol)}), and all ${healthyItems.length} items are safely above their reorder thresholds.`;

  const observations: string[] = [];

  if (outOfStock.length > 0) {
    const sample = outOfStock
      .slice(0, 3)
      .map((p) => `${p.name} (${p.sku})`)
      .join(', ');
    observations.push(
      `Out-of-stock alert: ${outOfStock.length} product${outOfStock.length === 1 ? '' : 's'} at 0 units — ${sample}${outOfStock.length > 3 ? ` and ${outOfStock.length - 3} more` : ''}.`
    );
  }

  if (lowStockOnly.length > 0) {
    const sample = lowStockOnly
      .slice(0, 3)
      .map((p) => `${p.name} (${p.sku}: ${p.stock}/${p.reorderLevel})`)
      .join(', ');
    observations.push(
      `Low-stock watch: ${lowStockOnly.length} item${lowStockOnly.length === 1 ? '' : 's'} near depletion — ${sample}${lowStockOnly.length > 3 ? ` and ${lowStockOnly.length - 3} more` : ''}.`
    );
  } else if (outOfStock.length === 0) {
    observations.push(
      `Healthy stock buffer: All ${products.length} catalog products exceed their configured reorder levels.`
    );
  }

  if (movements.length > 0) {
    observations.push(
      `Logged activity across ${movements.length} Firestore transaction${movements.length === 1 ? '' : 's'}: +${stockInUnits} units stocked in and -${stockOutUnits} units sold/issued.`
    );
  } else {
    observations.push(
      `No stock movements logged yet — record Stock In or Stock Out transactions to track sales velocity.`
    );
  }

  const attentionProducts = [...outOfStock, ...lowStockOnly].sort((a, b) => {
    if (a.stock === 0 && b.stock !== 0) return -1;
    if (a.stock !== 0 && b.stock === 0) return 1;
    const ratioA = a.stock / Math.max(1, a.reorderLevel);
    const ratioB = b.stock / Math.max(1, b.reorderLevel);
    return ratioA - ratioB;
  });

  const reorderSuggestions: FallbackReorderSuggestion[] = attentionProducts
    .slice(0, 6)
    .map((p) => {
      const recentOut =
        outByProductId.get(p.id) ?? outBySku.get(p.sku.toUpperCase()) ?? 0;
      const targetStock = Math.max(
        p.reorderLevel * 2,
        p.reorderLevel + Math.min(recentOut, 25),
        p.reorderLevel > 0 ? p.reorderLevel + 5 : 10
      );
      const suggestedOrderQty = Math.max(1, targetStock - p.stock);
      const urgency: 'critical' | 'warning' =
        p.stock <= 0 ? 'critical' : 'warning';

      const baseReason =
        p.stock <= 0
          ? `Out of stock (reorder threshold ${p.reorderLevel})`
          : `${p.stock} left vs reorder level ${p.reorderLevel}`;
      const reason =
        recentOut > 0
          ? `${baseReason} · ${recentOut} units moved out in history`
          : baseReason;

      return {
        productName: p.name,
        sku: p.sku,
        currentStock: p.stock,
        reorderLevel: p.reorderLevel,
        suggestedOrderQty,
        urgency,
        reason,
      };
    });

  return {
    summary,
    observations,
    reorderSuggestions,
    calculatedAt: new Date().toISOString(),
  };
}
