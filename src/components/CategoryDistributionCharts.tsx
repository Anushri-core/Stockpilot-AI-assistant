import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Layers, PieChart as PieChartIcon } from 'lucide-react';
import { CurrencySymbol, Product } from '../types/inventory';
import { formatCurrency, getStockStatus } from '../services/inventoryStorage';
import { getCategoryMeta } from './ProductVisuals';

interface CategoryDistributionChartsProps {
  products: Product[];
  currencySymbol: CurrencySymbol;
}

interface CategoryDatum {
  category: string;
  shortName: string;
  units: number;
  reorderTarget: number;
  skuCount: number;
  lowStockCount: number;
  totalValue: number;
  sharePct: number;
  color: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  'Notebooks & Paper': '#477BFF',
  'Writing Supplies': '#986BFF',
  'School Essentials': '#35C99A',
  'Art Supplies': '#FFC66D',
  'Office Supplies': '#36C9E8',
  Accessories: '#FF647C',
};

const FALLBACK_COLORS = [
  '#477BFF',
  '#986BFF',
  '#36C9E8',
  '#35C99A',
  '#FFC66D',
  '#FF647C',
];

function shortenCategoryLabel(label: string): string {
  switch (label) {
    case 'Notebooks & Paper':
      return 'Notebooks';
    case 'Writing Supplies':
      return 'Writing';
    case 'School Essentials':
      return 'School';
    case 'Art Supplies':
      return 'Art';
    case 'Office Supplies':
      return 'Office';
    default:
      return label.length > 12 ? `${label.slice(0, 11)}…` : label;
  }
}

interface TooltipPayloadItem {
  payload?: CategoryDatum;
}

function CategoryChartTooltip({
  active,
  payload,
  currencySymbol,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  currencySymbol: CurrencySymbol;
}) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div className="rounded-xl bg-[#101426] border border-[#303B5C] px-3.5 py-2.5 shadow-2xl text-xs text-[#F5F7FF] min-w-[190px]">
      <div className="flex items-center gap-2 font-semibold text-[#F5F7FF]">
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: d.color }}
        />
        <span>{d.category}</span>
      </div>
      <div className="mt-2 space-y-1 font-mono tabular-nums text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#A7B1CC] font-sans">Available Stock</span>
          <span className="font-bold text-[#36C9E8]">{d.units} units</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#A7B1CC] font-sans">Reorder Baseline</span>
          <span className="font-semibold text-[#C0A2FF]">
            {d.reorderTarget} units
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#A7B1CC] font-sans">Catalog Share</span>
          <span className="font-semibold text-[#35C99A]">{d.sharePct}%</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#A7B1CC] font-sans">SKUs Tracked</span>
          <span className="text-[#F5F7FF]">
            {d.skuCount} ({d.lowStockCount} low/out)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#303B5C]">
          <span className="text-[#A7B1CC] font-sans">Stock Value</span>
          <span className="font-semibold text-[#FFC66D]">
            {formatCurrency(d.totalValue, currencySymbol)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CategoryDistributionCharts({
  products,
  currencySymbol,
}: CategoryDistributionChartsProps) {
  const { data, totalUnits } = useMemo(() => {
    const map = new Map<
      string,
      {
        category: string;
        units: number;
        reorderTarget: number;
        skuCount: number;
        lowStockCount: number;
        totalValue: number;
      }
    >();

    let grandTotalUnits = 0;
    for (const p of products) {
      const normalized = getCategoryMeta(p.category).normalizedLabel;
      const isLow = getStockStatus(p) !== 'in-stock' ? 1 : 0;
      const value = p.stock * p.unitPrice;
      grandTotalUnits += p.stock;

      const existing = map.get(normalized);
      if (existing) {
        existing.units += p.stock;
        existing.reorderTarget += p.reorderLevel;
        existing.skuCount += 1;
        existing.lowStockCount += isLow;
        existing.totalValue += value;
      } else {
        map.set(normalized, {
          category: normalized,
          units: p.stock,
          reorderTarget: p.reorderLevel,
          skuCount: 1,
          lowStockCount: isLow,
          totalValue: value,
        });
      }
    }

    const sorted: CategoryDatum[] = Array.from(map.values())
      .sort((a, b) => b.units - a.units || b.skuCount - a.skuCount)
      .map((item, idx) => ({
        ...item,
        shortName: shortenCategoryLabel(item.category),
        sharePct:
          grandTotalUnits > 0
            ? Math.round((item.units / grandTotalUnits) * 100)
            : 0,
        color:
          CATEGORY_COLORS[item.category] ??
          FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      }));

    return { data: sorted, totalUnits: grandTotalUnits };
  }, [products]);

  if (data.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Bar Chart: Stock Levels vs Reorder Threshold by Category */}
      <div className="lg:col-span-7 rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 sm:p-6 flex flex-col justify-between shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#477BFF]/15 border border-[#477BFF]/35 text-[#36C9E8] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#F5F7FF]">
                Stock Distribution by Category
              </h3>
              <p className="text-xs text-[#A7B1CC] mt-0.5">
                Current shelf stock vs. category reorder baseline
              </p>
            </div>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#36C9E8]">
            {data.length} {data.length === 1 ? 'category' : 'categories'}
          </span>
        </div>

        <div className="mt-4 h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
              barGap={6}
            >
              <defs>
                <linearGradient id="stockUnitsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#36C9E8" stopOpacity={1} />
                  <stop offset="100%" stopColor="#477BFF" stopOpacity={0.9} />
                </linearGradient>
                <linearGradient id="reorderBaseGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#986BFF" stopOpacity={0.95} />
                  <stop offset="100%" stopColor="#6D47D9" stopOpacity={0.8} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#303B5C"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="shortName"
                tick={{ fill: '#A7B1CC', fontSize: 11 }}
                axisLine={{ stroke: '#303B5C' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: '#A7B1CC', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(71, 123, 255, 0.08)' }}
                content={
                  <CategoryChartTooltip currencySymbol={currencySymbol} />
                }
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                formatter={(value) => (
                  <span className="text-[#A7B1CC] font-medium">{value}</span>
                )}
              />
              <Bar
                dataKey="units"
                name="Available Stock"
                fill="url(#stockUnitsGrad)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
              <Bar
                dataKey="reorderTarget"
                name="Reorder Baseline"
                fill="url(#reorderBaseGrad)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Donut Chart: Category Share of Total Inventory */}
      <div className="lg:col-span-5 rounded-2xl bg-[#1C2540] border border-[#303B5C] p-5 sm:p-6 flex flex-col justify-between shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#986BFF]/15 border border-[#986BFF]/35 text-[#C0A2FF] flex items-center justify-center shrink-0">
              <PieChartIcon className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#F5F7FF]">
                Category Stock Share
              </h3>
              <p className="text-xs text-[#A7B1CC] mt-0.5">
                Proportion of total units on shelves
              </p>
            </div>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-[#35C99A]">
            {totalUnits}u total
          </span>
        </div>

        {totalUnits === 0 ? (
          <div className="py-16 text-center text-xs text-[#A7B1CC]">
            All tracked categories currently have 0 units in stock. Restock items to view share distribution.
          </div>
        ) : (
          <div className="mt-3 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
            <div className="relative h-[196px] w-full sm:w-[196px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="units"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    stroke="#1C2540"
                    strokeWidth={2}
                  >
                    {data.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <CategoryChartTooltip currencySymbol={currencySymbol} />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold font-mono tabular-nums text-[#F5F7FF]">
                  {totalUnits}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wider text-[#A7B1CC]">
                  Units
                </span>
              </div>
            </div>

            <div className="w-full space-y-2 min-w-0">
              {data.map((entry) => (
                <div
                  key={entry.category}
                  className="flex items-center justify-between gap-2.5 rounded-lg bg-[#222D4A]/75 border border-[#303B5C] px-3 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-[#F5F7FF] truncate font-medium">
                      {entry.category}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-[11px] shrink-0">
                    <span className="font-semibold text-[#F5F7FF]">
                      {entry.units}u
                    </span>{' '}
                    <span className="text-[#A7B1CC]">({entry.sharePct}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
