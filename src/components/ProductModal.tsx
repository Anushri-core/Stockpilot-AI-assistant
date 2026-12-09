import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CurrencySymbol,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
} from '../types/inventory';
import { validateProductInput } from '../services/inventoryStorage';
import { getCategoryMeta, ProductThumbnail } from './ProductVisuals';

interface ProductModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  existingProducts: Product[];
  defaultReorderLevel: number;
  currencySymbol: CurrencySymbol;
  onClose: () => void;
  onSave: (data: {
    name: string;
    sku: string;
    category: ProductCategory;
    stock: number;
    reorderLevel: number;
    unitPrice: number;
    imageUrl?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function ProductModal({
  isOpen,
  editingProduct,
  existingProducts,
  defaultReorderLevel,
  currencySymbol,
  onClose,
  onSave,
}: ProductModalProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Notebooks & Paper');
  const [stockStr, setStockStr] = useState('0');
  const [reorderStr, setReorderStr] = useState(String(defaultReorderLevel));
  const [priceStr, setPriceStr] = useState('0');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setSku(editingProduct.sku);
      // Normalize legacy category names cleanly for the dropdown while keeping compatibility
      const mappedLabel = getCategoryMeta(editingProduct.category).normalizedLabel as ProductCategory;
      setCategory(
        PRODUCT_CATEGORIES.includes(mappedLabel)
          ? mappedLabel
          : 'Notebooks & Paper'
      );
      setStockStr(String(editingProduct.stock));
      setReorderStr(String(editingProduct.reorderLevel));
      setPriceStr(String(editingProduct.unitPrice));
      setImageUrl(editingProduct.imageUrl ?? '');
    } else {
      setName('');
      setSku('');
      setCategory('Notebooks & Paper');
      setStockStr('0');
      setReorderStr(String(defaultReorderLevel));
      setPriceStr('0');
      setImageUrl('');
    }
    setError(null);
    setIsSaving(false);
  }, [isOpen, editingProduct, defaultReorderLevel]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const stock = editingProduct ? editingProduct.stock : Number(stockStr);
    const reorderLevel = Number(reorderStr);
    const unitPrice = priceStr.trim() === '' ? 0 : Number(priceStr);
    const trimmedImage = imageUrl.trim();

    const validation = validateProductInput(
      {
        name,
        sku,
        category,
        stock,
        reorderLevel,
        unitPrice,
        imageUrl: trimmedImage,
      },
      existingProducts,
      editingProduct?.id
    );

    if (!validation.valid) {
      setError(validation.error ?? 'Please check the form fields.');
      return;
    }

    setIsSaving(true);
    setError(null);
    const result = await onSave({
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      category,
      stock,
      reorderLevel,
      unitPrice,
      imageUrl: trimmedImage ? trimmedImage : undefined,
    });
    setIsSaving(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to save product right now.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090D1A]/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#303B5C] bg-[#151B31]">
          <div className="flex items-center gap-3">
            <ProductThumbnail
              name={name || 'Stationery Item'}
              sku={sku}
              category={category}
              imageUrl={imageUrl}
              size="sm"
            />
            <div>
              <h2
                id="product-modal-title"
                className="text-lg font-semibold text-[#F5F7FF]"
              >
                {editingProduct ? 'Edit Product Details' : 'Add New Product'}
              </h2>
              <p className="text-xs text-[#A7B1CC] mt-0.5">
                {editingProduct
                  ? 'Update catalog details, category photo, or reorder level.'
                  : 'Register a stationery item with automatic category photo.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A] transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-[#FF647C]/15 border border-[#FF647C]/40 px-4 py-3 text-sm text-[#FF8599]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="product-name"
              className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
            >
              Product Name <span className="text-[#FF647C]">*</span>
            </label>
            <input
              id="product-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Notebook"
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="product-sku"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                SKU Code <span className="text-[#FF647C]">*</span>
              </label>
              <input
                id="product-sku"
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="e.g., NB001"
                className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm font-mono text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
              />
            </div>

            <div>
              <label
                htmlFor="product-category"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                Category
              </label>
              <select
                id="product-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="product-stock"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                {editingProduct ? 'Current Stock' : 'Initial Stock'}
              </label>
              {editingProduct ? (
                <div
                  id="product-stock"
                  className="w-full rounded-xl border border-[#303B5C] bg-[#222D4A] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#A7B1CC]"
                >
                  {editingProduct.stock} units
                </div>
              ) : (
                <input
                  id="product-stock"
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={stockStr}
                  onChange={(e) => setStockStr(e.target.value)}
                  className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="product-reorder"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                Reorder Level <span className="text-[#FF647C]">*</span>
              </label>
              <input
                id="product-reorder"
                type="number"
                min={0}
                step={1}
                required
                value={reorderStr}
                onChange={(e) => setReorderStr(e.target.value)}
                className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
              />
            </div>

            <div>
              <label
                htmlFor="product-price"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                Unit Price ({currencySymbol})
              </label>
              <input
                id="product-price"
                type="number"
                min={0}
                step="0.01"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="product-image-url"
              className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
            >
              Custom Product Image URL (Optional)
            </label>
            <input
              id="product-image-url"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Leave blank to use default category studio photo"
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-[#303B5C]">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#A7B1CC] bg-[#222D4A] border border-[#303B5C] rounded-xl hover:text-[#F5F7FF] hover:border-[#477BFF]/50 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-55 disabled:cursor-not-allowed rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)] whitespace-nowrap"
            >
              {isSaving
                ? 'Saving...'
                : editingProduct
                  ? 'Save Changes'
                  : 'Add Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
