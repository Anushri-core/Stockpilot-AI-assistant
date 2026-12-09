import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { MovementType, StockStatus } from '../types/inventory';

export function StockStatusIndicator({ status }: { status: StockStatus }) {
  if (status === 'out-of-stock') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#FF647C]/15 border border-[#FF647C]/35 text-xs font-semibold text-[#FF8599] whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 shrink-0 text-[#FF647C]" aria-hidden="true" />
        <span>Out of Stock</span>
      </span>
    );
  }

  if (status === 'low-stock') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#FFC66D]/15 border border-[#FFC66D]/35 text-xs font-semibold text-[#FFC66D] whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Low Stock</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#35C99A]/15 border border-[#35C99A]/35 text-xs font-semibold text-[#5EEAD4] whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#35C99A]" aria-hidden="true" />
      <span>In Stock</span>
    </span>
  );
}

export function MovementTypeIndicator({ type }: { type: MovementType }) {
  if (type === 'in') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#35C99A] whitespace-nowrap">
        <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Stock In</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C0A2FF] whitespace-nowrap">
      <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[#986BFF]" aria-hidden="true" />
      <span>Stock Out</span>
    </span>
  );
}
