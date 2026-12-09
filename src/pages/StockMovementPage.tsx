import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  MovementRecord,
  MovementType,
  Product,
} from '../types/inventory';
import {
  formatTimestamp,
  getStockStatus,
  validateStockMovement,
} from '../services/inventoryStorage';
import {
  MovementTypeIndicator,
  StockStatusIndicator,
} from '../components/StatusIndicator';
import { CategoryLabel, ProductThumbnail } from '../components/ProductVisuals';

interface StockMovementPageProps {
  products: Product[];
  movements: MovementRecord[];
  preselectedProductId: string | null;
  preselectedType: MovementType;
  onRecordMovement: (input: {
    productId: string;
    type: MovementType;
    quantity: number;
    note: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    resultingStock?: number;
    lowStockTriggered?: boolean;
    productName?: string;
    sku?: string;
  }>;
  onOpenAddProduct: () => void;
}

export function StockMovementPage({
  products,
  movements,
  preselectedProductId,
  preselectedType,
  onRecordMovement,
  onOpenAddProduct,
}: StockMovementPageProps) {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [movementType, setMovementType] = useState<MovementType>('out');
  const [quantityStr, setQuantityStr] = useState<string>('1');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (
      preselectedProductId &&
      products.some((p) => p.id === preselectedProductId)
    ) {
      setSelectedProductId(preselectedProductId);
    } else if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    } else if (
      selectedProductId &&
      !products.some((p) => p.id === selectedProductId)
    ) {
      setSelectedProductId(products[0]?.id ?? '');
    }
  }, [preselectedProductId, products, selectedProductId]);

  useEffect(() => {
    setMovementType(preselectedType);
  }, [preselectedType]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const parsedQty = Number(quantityStr);
  const isQtyPositiveInt = Number.isInteger(parsedQty) && parsedQty > 0;

  const previewResultingStock = useMemo(() => {
    if (!selectedProduct || !isQtyPositiveInt) return null;
    return movementType === 'in'
      ? selectedProduct.stock + parsedQty
      : selectedProduct.stock - parsedQty;
  }, [selectedProduct, movementType, parsedQty, isQtyPositiveInt]);

  const isOverSelling =
    selectedProduct !== undefined &&
    movementType === 'out' &&
    isQtyPositiveInt &&
    parsedQty > selectedProduct.stock;

  const willTriggerLowStock =
    selectedProduct !== undefined &&
    previewResultingStock !== null &&
    previewResultingStock >= 0 &&
    previewResultingStock <= selectedProduct.reorderLevel;

  const productRecentMovements = useMemo(() => {
    if (!selectedProduct) return [];
    return movements
      .filter((m) => m.productId === selectedProduct.id)
      .slice(0, 5);
  }, [movements, selectedProduct]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validation = validateStockMovement(
      selectedProduct,
      movementType,
      parsedQty
    );

    if (!validation.valid) {
      setFeedback({
        kind: 'error',
        message: validation.error ?? 'Invalid stock movement.',
      });
      return;
    }

    setIsSubmitting(true);
    const result = await onRecordMovement({
      productId: selectedProduct!.id,
      type: movementType,
      quantity: parsedQty,
      note: note.trim(),
    });
    setIsSubmitting(false);

    if (!result.ok) {
      setFeedback({
        kind: 'error',
        message: result.error ?? 'Could not record movement.',
      });
      return;
    }

    if (result.lowStockTriggered) {
      setFeedback({
        kind: 'warning',
        message: `Movement saved to Firestore. Remaining stock for ${result.productName} (${result.sku}) is ${result.resultingStock}, which is at or below the reorder level — low-stock alert active.`,
      });
    } else {
      setFeedback({
        kind: 'success',
        message: `Movement saved to Firestore. ${result.productName} (${result.sku}) now has ${result.resultingStock} units in stock.`,
      });
    }

    setQuantityStr('1');
    setNote('');
  };

  if (products.length === 0) {
    return (
      <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-6 py-16 text-center shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        <h2 className="text-base font-semibold text-[#F5F7FF]">
          No products available for stock movement
        </h2>
        <p className="text-sm text-[#A7B1CC] mt-1">
          Add a product first before recording stock-in or sales transactions.
        </p>
        <button
          type="button"
          onClick={onOpenAddProduct}
          className="mt-5 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)]"
        >
          Add First Product
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Column */}
      <section className="lg:col-span-7 rounded-2xl bg-[#1C2540] border border-[#303B5C] p-6 shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        <div className="pb-4 border-b border-[#303B5C]">
          <h2 className="text-base font-semibold text-[#F5F7FF]">
            Record Stock Movement
          </h2>
          <p className="text-xs text-[#A7B1CC] mt-0.5">
            Log supplier restocks and student sales with live stock validation and history tracking.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {feedback && (
            <div
              role="alert"
              className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2.5 border ${
                feedback.kind === 'error'
                  ? 'bg-[#FF647C]/15 border-[#FF647C]/45 text-[#FF8599]'
                  : feedback.kind === 'warning'
                    ? 'bg-[#FFC66D]/15 border-[#FFC66D]/45 text-[#FFC66D]'
                    : 'bg-[#35C99A]/15 border-[#35C99A]/45 text-[#5EEAD4]'
              }`}
            >
              {feedback.kind === 'error' ? (
                <XCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              ) : feedback.kind === 'warning' ? (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <span className="font-medium">{feedback.message}</span>
            </div>
          )}

          {/* Transaction Type */}
          <div>
            <span className="block text-sm font-medium text-[#F5F7FF] mb-2">
              Transaction Type
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setMovementType('in');
                  setFeedback(null);
                }}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border text-sm font-semibold transition-all ${
                  movementType === 'in'
                    ? 'bg-[#35C99A]/15 border-[#35C99A] text-[#5EEAD4] shadow-[0_4px_16px_rgba(53,201,154,0.2)]'
                    : 'bg-[#222D4A] border-[#303B5C] text-[#A7B1CC] hover:text-[#F5F7FF] hover:border-[#35C99A]/50'
                }`}
              >
                <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                <span>Stock In (Restock)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMovementType('out');
                  setFeedback(null);
                }}
                className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border text-sm font-semibold transition-all ${
                  movementType === 'out'
                    ? 'bg-[#986BFF]/15 border-[#986BFF] text-[#C0A2FF] shadow-[0_4px_16px_rgba(152,107,255,0.2)]'
                    : 'bg-[#222D4A] border-[#303B5C] text-[#A7B1CC] hover:text-[#F5F7FF] hover:border-[#986BFF]/50'
                }`}
              >
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                <span>Stock Out (Sale)</span>
              </button>
            </div>
          </div>

          {/* Product Selection Area with Selected Product Thumbnail */}
          <div className="space-y-3">
            <label
              htmlFor="movement-product"
              className="block text-sm font-medium text-[#F5F7FF]"
            >
              Product
            </label>

            <select
              id="movement-product"
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                setFeedback(null);
              }}
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — Available: {p.stock}
                </option>
              ))}
            </select>

            {selectedProduct && (
              <div className="group rounded-xl bg-[#222D4A] border border-[#303B5C] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ProductThumbnail
                    name={selectedProduct.name}
                    sku={selectedProduct.sku}
                    category={selectedProduct.category}
                    imageUrl={selectedProduct.imageUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#F5F7FF] truncate">
                        {selectedProduct.name}
                      </span>
                      <span className="text-xs font-mono font-semibold text-[#36C9E8] shrink-0">
                        {selectedProduct.sku}
                      </span>
                    </div>
                    <div className="mt-0.5">
                      <CategoryLabel category={selectedProduct.category} compact />
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] text-[#A7B1CC]">Available</div>
                  <div className="text-sm font-mono tabular-nums font-bold text-[#F5F7FF]">
                    {selectedProduct.stock} units
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quantity Input & Quick Presets */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="movement-quantity"
                className="block text-sm font-medium text-[#F5F7FF]"
              >
                Quantity
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 3, 5, 10].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setQuantityStr(String(preset));
                      setFeedback(null);
                    }}
                    className="px-2.5 py-1 text-xs font-mono font-semibold rounded-lg bg-[#222D4A] border border-[#303B5C] hover:border-[#986BFF] hover:bg-[#2A3759] text-[#F5F7FF] transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="movement-quantity"
              type="number"
              min={1}
              step={1}
              required
              value={quantityStr}
              onChange={(e) => {
                setQuantityStr(e.target.value);
                setFeedback(null);
              }}
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            />
          </div>

          {/* Reference Field */}
          <div>
            <label
              htmlFor="movement-note"
              className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
            >
              Reference / Note
            </label>
            <input
              id="movement-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                movementType === 'in'
                  ? 'e.g., Supplier invoice #104'
                  : 'e.g., Counter sale to student'
              }
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            />
          </div>

          {/* Live Calculation Preview */}
          {selectedProduct && (
            <div
              role={isOverSelling ? 'alert' : undefined}
              className={`rounded-xl p-4 border ${
                isOverSelling
                  ? 'bg-[#FF647C]/12 border-[#FF647C]/45'
                  : willTriggerLowStock
                    ? 'bg-[#FFC66D]/12 border-[#FFC66D]/45'
                    : 'bg-[#222D4A] border-[#303B5C]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#A7B1CC]">
                {isOverSelling ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FF8599]">
                    <XCircle className="w-4 h-4 shrink-0 text-[#FF647C]" aria-hidden="true" />
                    <span>Insufficient Stock</span>
                  </span>
                ) : (
                  <span className="font-semibold text-[#F5F7FF]">
                    Balance Calculation Preview
                  </span>
                )}
                <span className="font-mono font-medium">
                  Reorder Level: {selectedProduct.reorderLevel}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-[#151B31] px-3 py-2.5 border border-[#303B5C]">
                  <div className="text-xs text-[#A7B1CC]">Current Stock</div>
                  <div className="text-lg font-mono tabular-nums font-bold text-[#F5F7FF]">
                    {selectedProduct.stock}
                  </div>
                </div>

                <div className="rounded-xl bg-[#151B31] px-3 py-2.5 border border-[#303B5C]">
                  <div className="text-xs text-[#A7B1CC]">
                    {isOverSelling
                      ? 'Requested Qty'
                      : movementType === 'in'
                        ? 'Adding'
                        : 'Selling'}
                  </div>
                  <div
                    className={`text-lg font-mono tabular-nums font-bold ${
                      isOverSelling
                        ? 'text-[#FF8599]'
                        : movementType === 'in'
                          ? 'text-[#35C99A]'
                          : 'text-[#C0A2FF]'
                    }`}
                  >
                    {isQtyPositiveInt
                      ? isOverSelling
                        ? parsedQty
                        : `${movementType === 'in' ? '+' : '-'}${parsedQty}`
                      : '—'}
                  </div>
                </div>

                <div
                  className={`rounded-xl px-3 py-2.5 border flex flex-col justify-center ${
                    isOverSelling
                      ? 'bg-[#FF647C]/15 border-[#FF647C]/45'
                      : 'bg-[#151B31] border-[#303B5C]'
                  }`}
                >
                  <div className="text-xs text-[#A7B1CC]">
                    {isOverSelling ? 'Validation' : 'Remaining'}
                  </div>
                  {isOverSelling ? (
                    <div className="text-xs sm:text-sm font-semibold text-[#FF8599] leading-tight mt-0.5">
                      Transaction Not Allowed
                    </div>
                  ) : (
                    <div
                      className={`text-lg font-mono tabular-nums font-bold ${
                        willTriggerLowStock
                          ? 'text-[#FFC66D]'
                          : 'text-[#35C99A]'
                      }`}
                    >
                      {previewResultingStock !== null
                        ? previewResultingStock
                        : '—'}
                    </div>
                  )}
                </div>
              </div>

              {isOverSelling && (
                <p className="mt-3 text-xs font-medium text-[#FF8599] leading-relaxed">
                  Insufficient Stock: Requested quantity ({parsedQty}) exceeds
                  available stock ({selectedProduct.stock}). This transaction
                  will be rejected and cannot be saved because negative
                  inventory is not allowed.
                </p>
              )}

              {!isOverSelling &&
                willTriggerLowStock &&
                previewResultingStock !== null && (
                  <p className="mt-2.5 text-xs font-medium text-[#FFC66D]">
                    Remaining stock ({previewResultingStock}) is at or below the
                    reorder level ({selectedProduct.reorderLevel}). A low-stock
                    alert will be displayed.
                  </p>
                )}
            </div>
          )}

          <div className="pt-1 flex items-center justify-end">
            <button
              type="submit"
              disabled={isOverSelling || isSubmitting}
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:brightness-100 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)] whitespace-nowrap"
            >
              {isSubmitting
                ? 'Saving Transaction...'
                : movementType === 'in'
                  ? 'Submit Stock In'
                  : 'Submit Stock Out'}
            </button>
          </div>
        </form>
      </section>

      {/* Product Context Panel */}
      <section className="lg:col-span-5 rounded-2xl bg-[#1C2540] border border-[#303B5C] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        {selectedProduct && (
          <>
            <div className="p-6 border-b border-[#303B5C]">
              <div className="group flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <ProductThumbnail
                    name={selectedProduct.name}
                    sku={selectedProduct.sku}
                    category={selectedProduct.category}
                    imageUrl={selectedProduct.imageUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-mono font-semibold text-[#36C9E8]">
                      {selectedProduct.sku}
                    </span>
                    <h3 className="text-lg font-semibold text-[#F5F7FF] mt-0.5 truncate">
                      {selectedProduct.name}
                    </h3>
                    <div className="mt-1">
                      <CategoryLabel category={selectedProduct.category} compact />
                    </div>
                  </div>
                </div>
                <StockStatusIndicator
                  status={getStockStatus(selectedProduct)}
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-4 py-3">
                  <div className="text-xs text-[#A7B1CC]">Available Stock</div>
                  <div className="text-2xl font-mono tabular-nums font-bold text-[#F5F7FF] mt-0.5">
                    {selectedProduct.stock}
                  </div>
                </div>
                <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-4 py-3">
                  <div className="text-xs text-[#A7B1CC]">Reorder Level</div>
                  <div className="text-2xl font-mono tabular-nums font-bold text-[#C0A2FF] mt-0.5">
                    {selectedProduct.reorderLevel}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-b border-[#303B5C] bg-[#222D4A]/60">
              <h4 className="text-xs font-semibold text-[#F5F7FF]">
                Recent History for This Item
              </h4>
            </div>

            {productRecentMovements.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-[#A7B1CC]">
                No movements recorded yet for {selectedProduct.name}.
              </div>
            ) : (
              <div className="divide-y divide-[#303B5C]/70">
                {productRecentMovements.map((m) => (
                  <div
                    key={m.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <MovementTypeIndicator type={m.type} />
                      <p className="text-xs text-[#A7B1CC] mt-0.5">
                        {m.note || 'No reference'} · {formatTimestamp(m.timestamp)}
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div
                        className={`font-bold ${
                          m.type === 'in'
                            ? 'text-[#35C99A]'
                            : 'text-[#C0A2FF]'
                        }`}
                      >
                        {m.type === 'in'
                          ? `+${m.quantity}`
                          : `-${m.quantity}`}
                      </div>
                      <div className="text-xs text-[#A7B1CC]">
                        Bal: {m.resultingStock}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
