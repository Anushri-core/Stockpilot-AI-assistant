import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CurrencySymbol,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  StockStatus,
} from '../types/inventory';
import { formatCurrency, getStockStatus } from '../services/inventoryStorage';
import { StockStatusIndicator } from '../components/StatusIndicator';
import {
  CategoryLabel,
  getCategoryMeta,
  ProductThumbnail,
} from '../components/ProductVisuals';

interface ProductsPageProps {
  products: Product[];
  currencySymbol: CurrencySymbol;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onMoveStock: (productId: string) => void;
  onLoadSampleData?: () => void;
}

type StatusFilter = 'all' | StockStatus;
type ViewMode = 'cards' | 'table';

export function ProductsPage({
  products,
  currencySymbol,
  onAddProduct,
  onEditProduct,
  onDeleteProduct,
  onMoveStock,
  onLoadSampleData,
}: ProductsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>(
    'all'
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const normalizedCategory = getCategoryMeta(p.category).normalizedLabel;
      const matchesSearch =
        q === '' ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        normalizedCategory.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === 'all' || normalizedCategory === categoryFilter;
      const matchesStatus =
        statusFilter === 'all' || getStockStatus(p) === statusFilter;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, searchQuery, categoryFilter, statusFilter]);

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product name, SKU, or category..."
              aria-label="Search products"
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-3.5 py-2 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | ProductCategory)
            }
            aria-label="Filter by category"
            className="rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2 text-sm text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
          >
            <option value="all">All Categories</option>
            {PRODUCT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-[#222D4A] border border-[#303B5C]"
            role="group"
            aria-label="Filter by stock status"
          >
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'in-stock', label: 'In Stock' },
                { value: 'low-stock', label: 'Low' },
                { value: 'out-of-stock', label: 'Out' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  statusFilter === tab.value
                    ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] text-white font-semibold shadow-sm'
                    : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Cards / Table Switcher */}
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-[#222D4A] border border-[#303B5C]"
            role="group"
            aria-label="Product view layout"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card grid view"
              title="Card grid view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                viewMode === 'cards'
                  ? 'bg-[#1C2540] text-[#F5F7FF] border border-[#303B5C] font-semibold shadow-sm'
                  : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#477BFF]" aria-hidden="true" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table list view"
              title="Table list view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#1C2540] text-[#F5F7FF] border border-[#303B5C] font-semibold shadow-sm'
                  : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
              }`}
            >
              <List className="w-3.5 h-3.5 text-[#986BFF]" aria-hidden="true" />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)] whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Empty States */}
      {products.length === 0 ? (
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-6 py-16 text-center shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
          <p className="text-base font-semibold text-[#F5F7FF]">
            Your product catalog is empty
          </p>
          <p className="text-sm text-[#A7B1CC] mt-1">
            Add your first stationery item (such as Notebook NB001) to start tracking stock.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add First Product</span>
            </button>
            {onLoadSampleData && (
              <button
                type="button"
                onClick={onLoadSampleData}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#F5F7FF] bg-[#222D4A] border border-[#303B5C] hover:border-[#477BFF]/60 hover:bg-[#2A3759] rounded-xl transition-all"
              >
                <span>Load Sample Catalog (NB001)</span>
              </button>
            )}
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-6 py-14 text-center shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
          <p className="text-base font-semibold text-[#F5F7FF]">
            No matching products found
          </p>
          <p className="text-sm text-[#A7B1CC] mt-1">
            Try a different search term or reset your active filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#477BFF] hover:bg-[#3A6AF0] rounded-xl transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        /* Dark Product Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProducts.map((product) => {
            const status = getStockStatus(product);
            return (
              <article
                key={product.id}
                className="group rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-[#986BFF]/65 shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
              >
                <div>
                  {/* Top Row: Thumbnail + Name + SKU + Status */}
                  <div className="flex items-start gap-3.5">
                    <ProductThumbnail
                      name={product.name}
                      sku={product.sku}
                      category={product.category}
                      imageUrl={product.imageUrl}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-[#36C9E8]">
                          {product.sku}
                        </span>
                        <StockStatusIndicator status={status} />
                      </div>
                      <h3 className="text-base font-semibold text-[#F5F7FF] mt-0.5 leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                      <div className="mt-1.5">
                        <CategoryLabel category={product.category} compact />
                      </div>
                    </div>
                  </div>

                  {/* Metrics Grid: Available Qty, Reorder Level, Unit Price */}
                  <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-2.5 py-2.5">
                      <div className="text-[11px] text-[#A7B1CC]">Available</div>
                      <div
                        className={`text-base font-mono tabular-nums font-bold mt-0.5 ${
                          status === 'out-of-stock'
                            ? 'text-[#FF8599]'
                            : status === 'low-stock'
                              ? 'text-[#FFC66D]'
                              : 'text-[#F5F7FF]'
                        }`}
                      >
                        {product.stock}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-2.5 py-2.5">
                      <div className="text-[11px] text-[#A7B1CC]">Reorder At</div>
                      <div className="text-base font-mono tabular-nums font-bold text-[#C0A2FF] mt-0.5">
                        {product.reorderLevel}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] px-2.5 py-2.5">
                      <div className="text-[11px] text-[#A7B1CC]">Unit Price</div>
                      <div className="text-base font-mono tabular-nums font-bold text-[#35C99A] mt-0.5">
                        {formatCurrency(product.unitPrice, currencySymbol)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-4 pt-3.5 border-t border-[#303B5C] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onMoveStock(product.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-lg transition-all whitespace-nowrap shadow-sm"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Move Stock</span>
                  </button>

                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditProduct(product)}
                      aria-label={`Edit ${product.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(product)}
                      aria-label={`Delete ${product.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#A7B1CC] hover:text-[#FF8599] hover:bg-[#FF647C]/15 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Dark Products Table */
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#303B5C] bg-[#222D4A] text-xs font-semibold text-[#A7B1CC]">
                  <th className="py-3.5 px-6">Product</th>
                  <th className="py-3.5 px-4">SKU</th>
                  <th className="py-3.5 px-4 text-right">Available Qty</th>
                  <th className="py-3.5 px-4 text-right">Reorder Level</th>
                  <th className="py-3.5 px-4 text-right">Unit Price</th>
                  <th className="py-3.5 px-4">Stock Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#303B5C]/70 text-sm">
                {filteredProducts.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <tr
                      key={product.id}
                      className="group hover:bg-[#222D4A]/65 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3">
                          <ProductThumbnail
                            name={product.name}
                            sku={product.sku}
                            category={product.category}
                            imageUrl={product.imageUrl}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#F5F7FF] truncate">
                              {product.name}
                            </div>
                            <div className="mt-0.5">
                              <CategoryLabel category={product.category} compact />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#36C9E8] whitespace-nowrap">
                        {product.sku}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[#F5F7FF]">
                        {product.stock}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#A7B1CC]">
                        {product.reorderLevel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#35C99A]">
                        {formatCurrency(product.unitPrice, currencySymbol)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StockStatusIndicator status={status} />
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onMoveStock(product.id)}
                            title="Record stock in or out"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-lg transition-all whitespace-nowrap shadow-sm"
                          >
                            <ArrowLeftRight
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Move</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditProduct(product)}
                            aria-label={`Edit ${product.name}`}
                            className="p-2 rounded-lg text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A] transition-colors"
                          >
                            <Pencil className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(product)}
                            aria-label={`Delete ${product.name}`}
                            className="p-2 rounded-lg text-[#A7B1CC] hover:text-[#FF8599] hover:bg-[#FF647C]/15 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
