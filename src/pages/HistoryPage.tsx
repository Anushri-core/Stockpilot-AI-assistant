import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { MovementRecord, MovementType, Product } from '../types/inventory';
import { formatTimestamp } from '../services/inventoryStorage';
import { MovementTypeIndicator } from '../components/StatusIndicator';
import { ProductThumbnail } from '../components/ProductVisuals';

interface HistoryPageProps {
  products: Product[];
  movements: MovementRecord[];
  onRecordMovement: () => void;
}

type TypeFilter = 'all' | MovementType;

export function HistoryPage({
  products,
  movements,
  onRecordMovement,
}: HistoryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');

  const productLookupBySku = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.sku.toUpperCase(), p);
    }
    return map;
  }, [products]);

  const filteredMovements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movements.filter((m) => {
      const matchesSearch =
        q === '' ||
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q);
      const matchesType = typeFilter === 'all' || m.type === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [movements, searchQuery, typeFilter]);

  const handleExportCsv = () => {
    if (filteredMovements.length === 0) return;

    const escapeCsv = (val: string | number) => {
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Timestamp',
      'Product Name',
      'SKU',
      'Type',
      'Quantity',
      'Previous Stock',
      'Remaining Stock',
      'Note',
    ];

    const rows = filteredMovements.map((m) => [
      new Date(m.timestamp).toISOString(),
      m.productName,
      m.sku,
      m.type === 'in' ? 'Stock In' : 'Stock Out',
      m.quantity,
      m.previousStock,
      m.resultingStock,
      m.note,
    ]);

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stockpilot-history-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product name, SKU, or note..."
            aria-label="Search movement history"
            className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-3.5 py-2 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-3">
          <div
            className="flex items-center gap-1 p-1 rounded-xl bg-[#222D4A] border border-[#303B5C]"
            role="group"
            aria-label="Filter by movement type"
          >
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'in', label: 'Stock In' },
                { value: 'out', label: 'Stock Out' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setTypeFilter(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  typeFilter === tab.value
                    ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] text-white font-semibold shadow-[0_4px_12px_rgba(71,123,255,0.28)]'
                    : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredMovements.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#F5F7FF] bg-[#222D4A] border border-[#303B5C] hover:border-[#36C9E8]/60 hover:bg-[#2A3759] disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#36C9E8]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] overflow-hidden">
        {movements.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-semibold text-[#F5F7FF]">
              No movement records yet
            </p>
            <p className="text-sm text-[#A7B1CC] mt-1">
              Every stock-in and stock-out transaction will appear here with timestamps.
            </p>
            <button
              type="button"
              onClick={onRecordMovement}
              className="mt-5 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_4px_14px_rgba(71,123,255,0.28)]"
            >
              Record Stock Movement
            </button>
          </div>
        ) : filteredMovements.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-semibold text-[#F5F7FF]">
              No matching transactions
            </p>
            <p className="text-sm text-[#A7B1CC] mt-1">
              Clear your search or movement type filter to view all history.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-[#36C9E8] bg-[#477BFF]/15 border border-[#477BFF]/40 hover:bg-[#477BFF]/25 rounded-xl transition-colors"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#303B5C] bg-[#222D4A] text-xs font-semibold text-[#A7B1CC]">
                  <th className="py-3.5 px-6">Timestamp</th>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4 text-right">Quantity</th>
                  <th className="py-3.5 px-4 text-right">Balance Change</th>
                  <th className="py-3.5 px-6">Reference / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#303B5C]/70 text-sm">
                {filteredMovements.map((m) => {
                  const matchedProduct = productLookupBySku.get(
                    m.sku.toUpperCase()
                  );
                  return (
                    <tr
                      key={m.id}
                      className="group hover:bg-[#222D4A]/65 transition-colors"
                    >
                      <td className="py-3.5 px-6 text-xs text-[#A7B1CC] whitespace-nowrap tabular-nums">
                        {formatTimestamp(m.timestamp)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <ProductThumbnail
                            name={m.productName}
                            sku={m.sku}
                            category={matchedProduct?.category}
                            imageUrl={matchedProduct?.imageUrl}
                            size="xs"
                          />
                          <div>
                            <div className="font-semibold text-[#F5F7FF]">
                              {m.productName}
                            </div>
                            <div className="text-xs font-mono text-[#A7B1CC]">
                              {m.sku}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <MovementTypeIndicator type={m.type} />
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono tabular-nums font-semibold ${
                          m.type === 'in'
                            ? 'text-[#35C99A]'
                            : 'text-[#C0A2FF]'
                        }`}
                      >
                        {m.type === 'in' ? `+${m.quantity}` : `-${m.quantity}`}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#A7B1CC] whitespace-nowrap">
                        {m.previousStock} →{' '}
                        <strong className="font-semibold text-[#F5F7FF]">
                          {m.resultingStock}
                        </strong>
                      </td>
                      <td className="py-3.5 px-6 text-xs text-[#A7B1CC] max-w-xs truncate">
                        {m.note || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
