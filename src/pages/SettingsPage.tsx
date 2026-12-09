import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Download,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CurrencySymbol,
  InventoryState,
  ShopSettings,
} from '../types/inventory';

interface SettingsPageProps {
  settings: ShopSettings;
  inventory: InventoryState;
  onUpdateSettings: (next: ShopSettings) => Promise<void>;
  onRequestReset: () => void;
}

export function SettingsPage({
  settings,
  inventory,
  onUpdateSettings,
  onRequestReset,
}: SettingsPageProps) {
  const [shopName, setShopName] = useState(settings.shopName);
  const [currencySymbol, setCurrencySymbol] = useState<CurrencySymbol>(
    settings.currencySymbol
  );
  const [defaultReorderStr, setDefaultReorderStr] = useState(
    String(settings.defaultReorderLevel)
  );
  const [savedBanner, setSavedBanner] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const parsedReorder = Math.max(
      0,
      Math.floor(Number(defaultReorderStr) || 0)
    );
    try {
      await onUpdateSettings({
        shopName: shopName.trim() || 'Campus Stationery Hub',
        currencySymbol,
        defaultReorderLevel: parsedReorder,
      });
      setSavedBanner(true);
      window.setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        settings,
        inventory,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stockpilot-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Store Preferences */}
      <section className="lg:col-span-7 rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#303B5C]">
          <div className="w-10 h-10 rounded-xl bg-[#477BFF]/15 border border-[#477BFF]/35 text-[#36C9E8] flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F5F7FF]">
              Store & Inventory Preferences
            </h2>
            <p className="text-xs text-[#A7B1CC] mt-0.5">
              Customize your campus shop profile, display currency, and default reorder threshold.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          {savedBanner && (
            <div
              role="status"
              className="rounded-xl bg-[#35C99A]/15 border border-[#35C99A]/35 px-4 py-3 text-sm font-medium text-[#5EEAD4] flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Settings saved and applied across StockPilot AI.</span>
            </div>
          )}

          <div>
            <label
              htmlFor="settings-shop-name"
              className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
            >
              Shop / Store Name
            </label>
            <input
              id="settings-shop-name"
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-currency"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                Display Currency
              </label>
              <select
                id="settings-currency"
                value={currencySymbol}
                onChange={(e) =>
                  setCurrencySymbol(e.target.value as CurrencySymbol)
                }
                className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
              >
                <option value="₹">₹ — Indian Rupee (INR)</option>
                <option value="$">$ — US Dollar (USD)</option>
                <option value="€">€ — Euro (EUR)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-default-reorder"
                className="block text-sm font-medium text-[#F5F7FF] mb-1.5"
              >
                Default Reorder Level
              </label>
              <input
                id="settings-default-reorder"
                type="number"
                min={0}
                step={1}
                value={defaultReorderStr}
                onChange={(e) => setDefaultReorderStr(e.target.value)}
                className="w-full rounded-xl border border-[#303B5C] bg-[#101426] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#F5F7FF] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-55 disabled:cursor-not-allowed rounded-xl transition-all shadow-[0_4px_16px_rgba(71,123,255,0.28)] whitespace-nowrap"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{isSaving ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Data Backup & Reset */}
      <section className="lg:col-span-5 rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#F5F7FF]">
            Cloud Storage & Backup
          </h2>
          <p className="text-xs text-[#A7B1CC] mt-1">
            All products, movements, and settings sync in real time with Firebase Cloud Firestore across devices.
          </p>
        </div>

        <div className="rounded-xl bg-[#222D4A] border border-[#303B5C] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between text-[#A7B1CC]">
            <span>Stored Products</span>
            <span className="font-mono tabular-nums font-semibold text-[#F5F7FF]">
              {inventory.products.length}
            </span>
          </div>
          <div className="flex items-center justify-between text-[#A7B1CC]">
            <span>Stored Movements</span>
            <span className="font-mono tabular-nums font-semibold text-[#F5F7FF]">
              {inventory.movements.length}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#F5F7FF] bg-[#222D4A] border border-[#303B5C] hover:border-[#477BFF]/60 hover:bg-[#2A3759] rounded-xl transition-all"
          >
            <Download className="w-4 h-4 text-[#36C9E8]" aria-hidden="true" />
            <span>Download Full JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={onRequestReset}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FFC66D] bg-[#FFC66D]/12 border border-[#FFC66D]/35 hover:bg-[#FFC66D]/20 rounded-xl transition-all"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset to Sample Data (NB001)</span>
          </button>
        </div>
      </section>
    </div>
  );
}
