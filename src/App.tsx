import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeftRight,
  Bot,
  CheckCircle2,
  Loader2,
  Menu,
  Plus,
  X,
} from 'lucide-react';
import { auth } from './firebase';
import {
  InventoryState,
  MovementType,
  NavPage,
  Product,
  ProductCategory,
  ShopSettings,
} from './types/inventory';
import { DEFAULT_SETTINGS, getStockStatus } from './services/inventoryStorage';
import {
  createProductInFirestore,
  deleteProductInFirestore,
  initializeUserStoreIfNeeded,
  InventoryValidationError,
  recordStockMovementInFirestore,
  resetToSampleDataInFirestore,
  subscribeInventory,
  updateProductInFirestore,
  updateShopSettingsInFirestore,
} from './services/inventoryFirestore';
import { AuthGate } from './components/AuthGate';
import { Sidebar } from './components/Sidebar';
import { ProductModal } from './components/ProductModal';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { StockMovementPage } from './pages/StockMovementPage';
import { LowStockPage } from './pages/LowStockPage';
import { HistoryPage } from './pages/HistoryPage';
import { AssistantPage } from './pages/AssistantPage';
import { SettingsPage } from './pages/SettingsPage';

const SECTION_CONTEXT: Record<NavPage, { badge: string; welcome: string }> = {
  dashboard: {
    badge: 'Overview',
    welcome:
      "Welcome back! Here's your inventory overview. Your intelligent command center for campus stationery inventory.",
  },
  products: {
    badge: 'Products',
    welcome:
      'Manage your campus stationery catalog, SKUs, available quantities, and reorder thresholds.',
  },
  movement: {
    badge: 'Stock Movement',
    welcome:
      'Record incoming restocks and counter sales with automatic stock balance validation.',
  },
  'low-stock': {
    badge: 'Low Stock Alerts',
    welcome:
      'Review items at or below reorder levels and trigger restocks before shortages happen.',
  },
  history: {
    badge: 'Movement History',
    welcome:
      'Full timestamped audit trail of every stock-in and stock-out transaction.',
  },
  assistant: {
    badge: 'AI Inventory Assistant',
    welcome:
      'Ask StockPilot AI Assistant for restock priorities, movement summaries, and SKU status.',
  },
  settings: {
    badge: 'Settings',
    welcome:
      'Configure store preferences, display currency, and cloud inventory backups.',
  },
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);

  const [inventory, setInventory] = useState<InventoryState>({
    products: [],
    movements: [],
  });
  const [settings, setSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modal states
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResettingData, setIsResettingData] = useState(false);

  // Pre-selection state when jumping to Stock Movement
  const [movementProductId, setMovementProductId] = useState<string | null>(
    null
  );
  const [movementType, setMovementType] = useState<MovementType>('out');
  const [actionToast, setActionToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setActionToast(msg);
  };

  useEffect(() => {
    if (!actionToast) return;
    const timer = window.setTimeout(() => setActionToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [actionToast]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser) {
        let verified = Boolean(nextUser.emailVerified);
        if (verified) {
          try {
            const tokenResult = await nextUser.getIdTokenResult();
            if (tokenResult.claims.email_verified !== true) {
              await nextUser.getIdToken(true);
              const refreshed = await nextUser.getIdTokenResult();
              verified = refreshed.claims.email_verified === true;
            }
          } catch {
            // Keep profile emailVerified state if token check fails transiently
          }
        }
        setUser(nextUser);
        setIsEmailVerified(verified);
        setAuthReady(true);
      } else {
        setUser(null);
        setIsEmailVerified(false);
        setAuthReady(true);
        setInventory({ products: [], movements: [] });
        setSettings(DEFAULT_SETTINGS);
        setIsLoadingData(false);
        setSyncError(null);
        setActivePage('dashboard');
        setIsMobileSidebarOpen(false);
        setMovementProductId(null);
      }
    });
    return unsubscribe;
  }, []);

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setIsEmailVerified(Boolean(auth.currentUser.emailVerified));
  };

  // Firestore Real-Time Subscriptions & First-Login LocalStorage Migration
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !isEmailVerified) return;

    let isCancelled = false;
    let unsubFirestore: (() => void) | null = null;
    setIsLoadingData(true);
    setSyncError(null);

    const startSync = async () => {
      try {
        const migrated = await initializeUserStoreIfNeeded(uid);
        if (isCancelled) return;
        if (migrated) {
          showToast(
            'Existing local inventory records migrated safely to Cloud Firestore.'
          );
        }

        let gotProducts = false;
        let gotMovements = false;
        const markReadyIfLoaded = () => {
          if (gotProducts && gotMovements && !isCancelled) {
            setIsLoadingData(false);
          }
        };

        unsubFirestore = subscribeInventory(uid, {
          onProducts: (products) => {
            if (isCancelled) return;
            gotProducts = true;
            setInventory((prev) => ({ ...prev, products }));
            markReadyIfLoaded();
          },
          onMovements: (movements) => {
            if (isCancelled) return;
            gotMovements = true;
            setInventory((prev) => ({ ...prev, movements }));
            markReadyIfLoaded();
          },
          onSettings: (nextSettings) => {
            if (isCancelled) return;
            setSettings(nextSettings);
          },
          onError: (msg) => {
            if (isCancelled) return;
            setSyncError(msg);
            setIsLoadingData(false);
          },
        });
      } catch (err: unknown) {
        if (isCancelled) return;
        setSyncError(
          err instanceof Error
            ? err.message
            : 'Unable to initialize Cloud Firestore connection.'
        );
        setIsLoadingData(false);
      }
    };

    void startSync();

    return () => {
      isCancelled = true;
      if (unsubFirestore) {
        unsubFirestore();
      }
    };
  }, [authReady, uid, isEmailVerified]);

  const lowStockCount = useMemo(
    () =>
      inventory.products.filter((p) => getStockStatus(p) !== 'in-stock').length,
    [inventory.products]
  );

  if (!authReady || !user || !isEmailVerified) {
    return (
      <AuthGate
        authReady={authReady}
        unverifiedUser={user && !isEmailVerified ? user : null}
        onRefreshVerification={handleRefreshVerification}
      />
    );
  }

  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    setEditingProduct(product);
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (data: {
    name: string;
    sku: string;
    category: ProductCategory;
    stock: number;
    reorderLevel: number;
    unitPrice: number;
    imageUrl?: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      if (editingProduct) {
        await updateProductInFirestore(user.uid, editingProduct.id, {
          name: data.name,
          sku: data.sku,
          category: data.category,
          reorderLevel: data.reorderLevel,
          unitPrice: data.unitPrice,
          imageUrl: data.imageUrl,
        });
      } else {
        await createProductInFirestore(user.uid, data);
      }

      setIsProductModalOpen(false);
      setEditingProduct(null);
      showToast(
        editingProduct
          ? `Updated "${data.name}" (${data.sku}) in Firestore.`
          : `Saved "${data.name}" (${data.sku}) with ${data.stock} units in Firestore.`
      );
      return { ok: true };
    } catch (err: unknown) {
      if (err instanceof InventoryValidationError) {
        return { ok: false, error: err.message };
      }
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Could not save product to Firestore.',
      };
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete || isDeletingProduct) return;
    setIsDeletingProduct(true);
    setSyncError(null);
    const target = productToDelete;
    try {
      await deleteProductInFirestore(user.uid, target);
      setProductToDelete(null);
      showToast(`Removed "${target.name}" (${target.sku}) from catalog.`);
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Could not delete product.'
      );
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleRecordMovement = async (input: {
    productId: string;
    type: MovementType;
    quantity: number;
    note: string;
  }): Promise<{
    ok: boolean;
    error?: string;
    resultingStock?: number;
    lowStockTriggered?: boolean;
    productName?: string;
    sku?: string;
  }> => {
    try {
      const result = await recordStockMovementInFirestore(user.uid, input);
      return {
        ok: true,
        resultingStock: result.resultingStock,
        lowStockTriggered: result.lowStockTriggered,
        productName: result.productName,
        sku: result.sku,
      };
    } catch (err: unknown) {
      if (err instanceof InventoryValidationError) {
        return { ok: false, error: err.message };
      }
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Atomic Firestore transaction failed. No changes were saved.',
      };
    }
  };

  const jumpToMovement = (productId: string, type: MovementType) => {
    setMovementProductId(productId);
    setMovementType(type);
    setActivePage('movement');
  };

  const handleUpdateSettings = async (next: ShopSettings) => {
    setSyncError(null);
    try {
      await updateShopSettingsInFirestore(user.uid, next);
      setSettings(next);
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Unable to save store settings.'
      );
      throw err;
    }
  };

  const handleConfirmReset = async () => {
    if (isResettingData) return;
    setIsResettingData(true);
    setSyncError(null);
    try {
      await resetToSampleDataInFirestore(user.uid);
      setIsResetConfirmOpen(false);
      setActivePage('dashboard');
      showToast(
        'Sample campus stationery inventory saved to Firestore (Notebook NB001 ready).'
      );
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Unable to load sample data.'
      );
    } finally {
      setIsResettingData(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Unable to sign out right now.'
      );
    }
  };

  const sectionMeta = SECTION_CONTEXT[activePage];

  return (
    <div className="min-h-screen flex bg-[#101426] text-[#F5F7FF] relative">
      {/* Subtle ambient deep-space blue & purple glows */}
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(152,107,255,0.12),transparent_50%),radial-gradient(ellipse_at_top_left,rgba(71,123,255,0.14),transparent_50%),radial-gradient(ellipse_at_bottom_right,rgba(54,201,232,0.06),transparent_45%)]"
        aria-hidden="true"
      />

      <Sidebar
        activePage={activePage}
        lowStockCount={lowStockCount}
        shopName={settings.shopName}
        userEmail={user.email ?? user.displayName ?? 'Authenticated User'}
        isOpenMobile={isMobileSidebarOpen}
        onNavigate={setActivePage}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSignOut={() => void handleSignOut()}
      />

      <div className="relative flex-1 flex flex-col min-w-0">
        {/* Dark Navy Sticky Header */}
        <header className="sticky top-0 z-20 bg-[#151B31]/90 backdrop-blur-md border-b border-[#303B5C] px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl text-[#A7B1CC] hover:text-[#F5F7FF] hover:bg-[#222D4A] transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 text-xs text-[#A7B1CC]">
                <span className="font-semibold text-[#36C9E8]">
                  {sectionMeta.badge}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{settings.shopName}</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#F5F7FF] truncate">
                Smart Inventory Management
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* AI Assistant Indicator */}
            <button
              type="button"
              onClick={() => setActivePage('assistant')}
              title="Open StockPilot AI Assistant"
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap ${
                activePage === 'assistant'
                  ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] border-transparent text-white shadow-[0_6px_18px_rgba(71,123,255,0.3)]'
                  : 'bg-[#1C2540] border-[#303B5C] text-[#F5F7FF] hover:bg-[#222D4A] hover:border-[#986BFF]/60'
              }`}
            >
              <Bot
                className={`w-3.5 h-3.5 ${
                  activePage === 'assistant' ? 'text-white' : 'text-[#C0A2FF]'
                }`}
                aria-hidden="true"
              />
              <span className="hidden md:inline">StockPilot AI</span>
            </button>

            {activePage !== 'movement' && (
              <button
                type="button"
                onClick={() => {
                  setMovementType('out');
                  setActivePage('movement');
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F5F7FF] bg-[#222D4A] border border-[#303B5C] hover:border-[#477BFF]/60 hover:bg-[#2A3759] rounded-xl transition-all whitespace-nowrap"
              >
                <ArrowLeftRight
                  className="w-3.5 h-3.5 text-[#36C9E8]"
                  aria-hidden="true"
                />
                <span>Record Movement</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Product</span>
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-sm text-[#A7B1CC]">{sectionMeta.welcome}</p>
            <span className="text-xs font-semibold text-[#C0A2FF] whitespace-nowrap">
              StockPilot AI · Smarter Stock. Better Decisions.
            </span>
          </div>

          {syncError && (
            <div
              role="alert"
              className="mb-5 rounded-xl bg-[#FF647C]/15 border border-[#FF647C]/45 px-4 py-3 text-sm text-[#FF8599] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle
                  className="w-4 h-4 shrink-0 text-[#FF647C]"
                  aria-hidden="true"
                />
                <span className="font-medium">{syncError}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                aria-label="Dismiss error"
                className="p-1 rounded-lg hover:bg-[#FF647C]/20 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {actionToast && (
            <div
              role="status"
              className="mb-5 rounded-xl bg-[#35C99A]/15 border border-[#35C99A]/40 px-4 py-3 text-sm text-[#5EEAD4] flex items-center justify-between gap-3 shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2
                  className="w-4 h-4 shrink-0 text-[#35C99A]"
                  aria-hidden="true"
                />
                <span className="font-medium">{actionToast}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionToast(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-[#35C99A]/20 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isLoadingData ? (
            <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-6 py-20 flex flex-col items-center justify-center text-center shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
              <Loader2
                className="w-8 h-8 text-[#477BFF] animate-spin"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-base font-semibold text-[#F5F7FF]">
                Loading Inventory from Cloud Firestore...
              </h2>
              <p className="mt-1 text-xs text-[#A7B1CC]">
                Syncing products, movement audit logs, and store preferences
              </p>
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardPage
                  products={inventory.products}
                  movements={inventory.movements}
                  shopName={settings.shopName}
                  currencySymbol={settings.currencySymbol}
                  onNavigate={setActivePage}
                  onOpenAddProduct={handleOpenAddProduct}
                  onQuickRestock={(id) => jumpToMovement(id, 'in')}
                />
              )}

              {activePage === 'products' && (
                <ProductsPage
                  products={inventory.products}
                  currencySymbol={settings.currencySymbol}
                  onAddProduct={handleOpenAddProduct}
                  onEditProduct={handleOpenEditProduct}
                  onDeleteProduct={(p) => setProductToDelete(p)}
                  onMoveStock={(id) => jumpToMovement(id, 'out')}
                  onLoadSampleData={() => setIsResetConfirmOpen(true)}
                />
              )}

              {activePage === 'movement' && (
                <StockMovementPage
                  products={inventory.products}
                  movements={inventory.movements}
                  preselectedProductId={movementProductId}
                  preselectedType={movementType}
                  onRecordMovement={handleRecordMovement}
                  onOpenAddProduct={handleOpenAddProduct}
                />
              )}

              {activePage === 'low-stock' && (
                <LowStockPage
                  products={inventory.products}
                  onRestockProduct={(id) => jumpToMovement(id, 'in')}
                  onViewAllProducts={() => setActivePage('products')}
                />
              )}

              {activePage === 'history' && (
                <HistoryPage
                  products={inventory.products}
                  movements={inventory.movements}
                  onRecordMovement={() => setActivePage('movement')}
                />
              )}

              {activePage === 'assistant' && (
                <AssistantPage
                  products={inventory.products}
                  movements={inventory.movements}
                  shopName={settings.shopName}
                  currencySymbol={settings.currencySymbol}
                />
              )}

              {activePage === 'settings' && (
                <SettingsPage
                  settings={settings}
                  inventory={inventory}
                  onUpdateSettings={handleUpdateSettings}
                  onRequestReset={() => setIsResetConfirmOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <ProductModal
        isOpen={isProductModalOpen}
        editingProduct={editingProduct}
        existingProducts={inventory.products}
        defaultReorderLevel={settings.defaultReorderLevel}
        currencySymbol={settings.currencySymbol}
        onClose={() => {
          setIsProductModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveProduct}
      />

      <ConfirmModal
        isOpen={productToDelete !== null}
        title="Delete Product"
        message={
          productToDelete
            ? `Are you sure you want to remove "${productToDelete.name}" (${productToDelete.sku}) from your Cloud Firestore catalog? Past movement history records will remain preserved.`
            : ''
        }
        confirmLabel="Delete Product"
        tone="danger"
        isBusy={isDeletingProduct}
        onConfirm={() => void handleConfirmDeleteProduct()}
        onCancel={() => setProductToDelete(null)}
      />

      <ConfirmModal
        isOpen={isResetConfirmOpen}
        title="Load Sample Catalog (NB001)"
        message="This will populate Cloud Firestore with the default campus stationery sample catalog (including Notebook NB001) and replace your current items and movement logs."
        confirmLabel="Load Sample Data"
        tone="primary"
        isBusy={isResettingData}
        onConfirm={() => void handleConfirmReset()}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
