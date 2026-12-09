export type ProductCategory =
  | 'Notebooks & Paper'
  | 'Writing Supplies'
  | 'School Essentials'
  | 'Art Supplies'
  | 'Office Supplies'
  | 'Accessories'
  // Legacy category names preserved for existing stored records
  | 'Pens & Writing'
  | 'Art & Drafting'
  | 'Desk & Office'
  | 'Filing & Folders';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Notebooks & Paper',
  'Writing Supplies',
  'School Essentials',
  'Art Supplies',
  'Office Supplies',
  'Accessories',
];

export type MovementType = 'in' | 'out';

export type NavPage =
  | 'dashboard'
  | 'products'
  | 'movement'
  | 'low-stock'
  | 'history'
  | 'assistant'
  | 'settings';

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: ProductCategory;
  stock: number;
  reorderLevel: number;
  unitPrice: number;
  imageUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MovementRecord {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: MovementType;
  quantity: number;
  previousStock: number;
  resultingStock: number;
  note: string;
  timestamp: string;
}

export interface InventoryState {
  products: Product[];
  movements: MovementRecord[];
}

export type CurrencySymbol = '₹' | '$' | '€';

export interface ShopSettings {
  shopName: string;
  currencySymbol: CurrencySymbol;
  defaultReorderLevel: number;
}

export type StockStatus = 'in-stock' | 'low-stock' | 'out-of-stock';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}
