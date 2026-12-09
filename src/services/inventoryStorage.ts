import {
  CurrencySymbol,
  InventoryState,
  MovementRecord,
  MovementType,
  Product,
  ProductCategory,
  ShopSettings,
  StockStatus,
  ValidationResult,
} from '../types/inventory';

const STORAGE_KEY = 'campus_stock_inventory_v1';
const SETTINGS_KEY = 'stockpilot_settings_v1';

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'Campus Stationery Hub',
  currencySymbol: '₹',
  defaultReorderLevel: 5,
};

export function loadShopSettings(): ShopSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ShopSettings>;
    return {
      shopName:
        typeof parsed.shopName === 'string' && parsed.shopName.trim()
          ? parsed.shopName.trim()
          : DEFAULT_SETTINGS.shopName,
      currencySymbol:
        parsed.currencySymbol === '$' ||
        parsed.currencySymbol === '€' ||
        parsed.currencySymbol === '₹'
          ? parsed.currencySymbol
          : DEFAULT_SETTINGS.currencySymbol,
      defaultReorderLevel:
        typeof parsed.defaultReorderLevel === 'number' &&
        Number.isInteger(parsed.defaultReorderLevel) &&
        parsed.defaultReorderLevel >= 0
          ? parsed.defaultReorderLevel
          : DEFAULT_SETTINGS.defaultReorderLevel,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveShopSettings(settings: ShopSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getStockStatus(product: Pick<Product, 'stock' | 'reorderLevel'>): StockStatus {
  if (product.stock <= 0) {
    return 'out-of-stock';
  }
  if (product.stock <= product.reorderLevel) {
    return 'low-stock';
  }
  return 'in-stock';
}

export function createSeedData(): InventoryState {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  const products: Product[] = [
    {
      id: 'prod-nb001',
      name: 'Notebook',
      sku: 'NB001',
      category: 'Notebooks & Paper',
      stock: 7,
      reorderLevel: 5,
      unitPrice: 45,
      createdAt: minsAgo(180),
      updatedAt: minsAgo(25),
    },
    {
      id: 'prod-gp012',
      name: 'Gel Pen — Blue (Pack of 5)',
      sku: 'GP012',
      category: 'Pens & Writing',
      stock: 4,
      reorderLevel: 8,
      unitPrice: 60,
      createdAt: minsAgo(320),
      updatedAt: minsAgo(48),
    },
    {
      id: 'prod-ap004',
      name: 'A4 Graph Paper Pad (50 Sheets)',
      sku: 'AP004',
      category: 'Notebooks & Paper',
      stock: 3,
      reorderLevel: 5,
      unitPrice: 55,
      createdAt: minsAgo(400),
      updatedAt: minsAgo(70),
    },
    {
      id: 'prod-mp007',
      name: 'Mechanical Pencil 0.5mm',
      sku: 'MP007',
      category: 'Pens & Writing',
      stock: 18,
      reorderLevel: 6,
      unitPrice: 35,
      createdAt: minsAgo(500),
      updatedAt: minsAgo(120),
    },
    {
      id: 'prod-gb002',
      name: 'Scientific Geometry Box',
      sku: 'GB002',
      category: 'Art & Drafting',
      stock: 0,
      reorderLevel: 4,
      unitPrice: 150,
      createdAt: minsAgo(620),
      updatedAt: minsAgo(95),
    },
    {
      id: 'prod-df019',
      name: 'Transparent Document Folder',
      sku: 'DF019',
      category: 'Filing & Folders',
      stock: 24,
      reorderLevel: 10,
      unitPrice: 25,
      createdAt: minsAgo(750),
      updatedAt: minsAgo(160),
    },
  ];

  const movements: MovementRecord[] = [
    {
      id: 'mov-nb001-out',
      productId: 'prod-nb001',
      productName: 'Notebook',
      sku: 'NB001',
      type: 'out',
      quantity: 3,
      previousStock: 10,
      resultingStock: 7,
      note: 'Counter sale — student purchase',
      timestamp: minsAgo(25),
    },
    {
      id: 'mov-gp012-out',
      productId: 'prod-gp012',
      productName: 'Gel Pen — Blue (Pack of 5)',
      sku: 'GP012',
      type: 'out',
      quantity: 6,
      previousStock: 10,
      resultingStock: 4,
      note: 'Department lab supply order',
      timestamp: minsAgo(48),
    },
    {
      id: 'mov-ap004-out',
      productId: 'prod-ap004',
      productName: 'A4 Graph Paper Pad (50 Sheets)',
      sku: 'AP004',
      type: 'out',
      quantity: 5,
      previousStock: 8,
      resultingStock: 3,
      note: 'Engineering drawing class batch',
      timestamp: minsAgo(70),
    },
    {
      id: 'mov-gb002-out',
      productId: 'prod-gb002',
      productName: 'Scientific Geometry Box',
      sku: 'GB002',
      type: 'out',
      quantity: 4,
      previousStock: 4,
      resultingStock: 0,
      note: 'Exam week counter sales',
      timestamp: minsAgo(95),
    },
    {
      id: 'mov-nb001-in',
      productId: 'prod-nb001',
      productName: 'Notebook',
      sku: 'NB001',
      type: 'in',
      quantity: 10,
      previousStock: 0,
      resultingStock: 10,
      note: 'Initial notebook batch added',
      timestamp: minsAgo(180),
    },
    {
      id: 'mov-mp007-in',
      productId: 'prod-mp007',
      productName: 'Mechanical Pencil 0.5mm',
      sku: 'MP007',
      type: 'in',
      quantity: 20,
      previousStock: 0,
      resultingStock: 20,
      note: 'Weekly stationery restock',
      timestamp: minsAgo(220),
    },
  ];

  return { products, movements };
}

export function loadInventoryState(): InventoryState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      saveInventoryState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<InventoryState>;
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.movements)) {
      const seed = createSeedData();
      saveInventoryState(seed);
      return seed;
    }
    return {
      products: parsed.products,
      movements: parsed.movements,
    };
  } catch {
    return createSeedData();
  }
}

export function saveInventoryState(state: InventoryState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readLegacyLocalStorage(): {
  inventory: InventoryState | null;
  settings: ShopSettings | null;
} {
  let inventory: InventoryState | null = null;
  let settings: ShopSettings | null = null;

  try {
    const rawInv = window.localStorage.getItem(STORAGE_KEY);
    if (rawInv) {
      const parsed = JSON.parse(rawInv) as Partial<InventoryState>;
      if (Array.isArray(parsed.products) && Array.isArray(parsed.movements)) {
        inventory = {
          products: parsed.products,
          movements: parsed.movements,
        };
      }
    }
  } catch {
    inventory = null;
  }

  try {
    const rawSet = window.localStorage.getItem(SETTINGS_KEY);
    if (rawSet) {
      settings = loadShopSettings();
    }
  } catch {
    settings = null;
  }

  return { inventory, settings };
}

export function validateProductInput(
  input: {
    name: string;
    sku: string;
    category: ProductCategory;
    stock: number;
    reorderLevel: number;
    unitPrice: number;
    imageUrl?: string;
  },
  existingProducts: Product[],
  editingProductId?: string
): ValidationResult {
  const trimmedName = input.name.trim();
  const normalizedSku = input.sku.trim().toUpperCase();
  const trimmedImage = (input.imageUrl ?? '').trim();

  if (trimmedName.length < 2 || trimmedName.length > 120) {
    return {
      valid: false,
      error: 'Product name must be between 2 and 120 characters.',
    };
  }

  if (!normalizedSku || normalizedSku.length > 32) {
    return {
      valid: false,
      error: 'SKU is required and must be 32 characters or fewer (e.g., NB001).',
    };
  }

  if (!/^[A-Z0-9_-]+$/.test(normalizedSku)) {
    return {
      valid: false,
      error: 'SKU may only contain letters, numbers, hyphens, or underscores.',
    };
  }

  const duplicateSku = existingProducts.find(
    (p) => p.sku.toUpperCase() === normalizedSku && p.id !== editingProductId
  );
  if (duplicateSku) {
    return {
      valid: false,
      error: `Duplicate SKU: "${normalizedSku}" is already assigned to ${duplicateSku.name}.`,
    };
  }

  if (!Number.isInteger(input.stock) || input.stock < 0) {
    return {
      valid: false,
      error: 'Stock quantity must be a whole number of 0 or greater.',
    };
  }

  if (!Number.isInteger(input.reorderLevel) || input.reorderLevel < 0) {
    return {
      valid: false,
      error: 'Reorder level must be a whole number of 0 or greater.',
    };
  }

  if (!Number.isFinite(input.unitPrice) || input.unitPrice < 0) {
    return {
      valid: false,
      error: 'Unit price must be 0 or greater.',
    };
  }

  if (trimmedImage.length > 500) {
    return {
      valid: false,
      error: 'Custom image URL must be 500 characters or fewer.',
    };
  }

  return { valid: true };
}

export function validateStockMovement(
  product: Product | undefined,
  type: MovementType,
  quantity: number
): ValidationResult {
  if (!product) {
    return { valid: false, error: 'Please select a valid product.' };
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    return {
      valid: false,
      error: 'Quantity must be a whole number greater than 0.',
    };
  }

  if (type === 'out' && quantity > product.stock) {
    return {
      valid: false,
      error: `Transaction rejected: Cannot sell ${quantity} units of ${product.name} (${product.sku}). Only ${product.stock} available in stock.`,
    };
  }

  return { valid: true };
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCurrency(
  amount: number,
  symbol: CurrencySymbol = '₹'
): string {
  const locale = symbol === '₹' ? 'en-IN' : 'en-US';
  return `${symbol}${amount.toLocaleString(locale, {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
