import {
  AlertTriangle,
  ArrowLeftRight,
  Bot,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  X,
} from 'lucide-react';
import { NavPage } from '../types/inventory';
import { StockPilotLogo } from './StockPilotLogo';

interface SidebarProps {
  activePage: NavPage;
  lowStockCount: number;
  shopName: string;
  userEmail: string;
  isOpenMobile: boolean;
  onNavigate: (page: NavPage) => void;
  onCloseMobile: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: {
  id: NavPage;
  label: string;
  icon: typeof LayoutDashboard;
  iconColor: string;
}[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, iconColor: 'text-[#477BFF]' },
  { id: 'products', label: 'Products', icon: Package, iconColor: 'text-[#986BFF]' },
  { id: 'movement', label: 'Stock Movement', icon: ArrowLeftRight, iconColor: 'text-[#35C99A]' },
  { id: 'low-stock', label: 'Low Stock Alerts', icon: AlertTriangle, iconColor: 'text-[#FFC66D]' },
  { id: 'history', label: 'Movement History', icon: History, iconColor: 'text-[#36C9E8]' },
  { id: 'assistant', label: 'AI Inventory Assistant', icon: Bot, iconColor: 'text-[#C0A2FF]' },
  { id: 'settings', label: 'Settings', icon: Settings, iconColor: 'text-[#A7B1CC]' },
];

export function Sidebar({
  activePage,
  lowStockCount,
  shopName,
  userEmail,
  isOpenMobile,
  onNavigate,
  onCloseMobile,
  onSignOut,
}: SidebarProps) {
  const handleSelect = (page: NavPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#151B31] border-r border-[#303B5C] w-72 select-none relative overflow-hidden">
      {/* Subtle dark ambient glows */}
      <div
        className="pointer-events-none absolute -top-20 -left-16 w-48 h-48 rounded-full bg-[#477BFF]/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-12 -right-14 w-44 h-44 rounded-full bg-[#986BFF]/12 blur-3xl"
        aria-hidden="true"
      />

      {/* Brand header */}
      <div className="relative flex items-center justify-between px-5 py-5 border-b border-[#303B5C]">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#477BFF] rounded-xl"
        >
          <StockPilotLogo size={42} />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-[#F5F7FF] whitespace-nowrap">
              StockPilot AI
            </div>
            <div className="text-[11px] font-semibold text-[#C0A2FF] leading-tight whitespace-nowrap">
              Smarter Stock. Better Decisions.
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A]"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav
        className="relative flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto"
        aria-label="Main navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 whitespace-nowrap border ${
                isActive
                  ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] border-transparent text-white shadow-[0_6px_18px_rgba(71,123,255,0.28)] font-semibold'
                  : 'text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A] hover:border-[#477BFF]/35 border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                    isActive ? 'text-white' : item.iconColor
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.id === 'low-stock' && lowStockCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-xs font-mono tabular-nums font-bold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#FFC66D]/15 border border-[#FFC66D]/35 text-[#FFC66D]'
                  }`}
                  aria-label={`${lowStockCount} low stock items`}
                >
                  {lowStockCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Store & Account Card */}
      <div className="relative p-4 border-t border-[#303B5C] space-y-2.5">
        <button
          type="button"
          onClick={() => handleSelect('settings')}
          className="w-full text-left rounded-xl bg-[#1C2540] hover:bg-[#222D4A] border border-[#303B5C] hover:border-[#986BFF]/50 px-4 py-3 transition-all duration-200 shadow-[0_6px_18px_rgba(0,0,0,0.2)]"
        >
          <p className="text-xs font-semibold text-[#F5F7FF] truncate">
            {shopName}
          </p>
          <p className="text-[11px] text-[#36C9E8] mt-0.5 truncate">
            Cloud Firestore Sync · {userEmail}
          </p>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#A7B1CC] hover:text-[#FF8599] bg-[#1C2540]/70 hover:bg-[#FF647C]/12 border border-[#303B5C] hover:border-[#FF647C]/40 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:flex lg:shrink-0">{sidebarContent}</aside>

      {/* Mobile overlay drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#090D1A]/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
