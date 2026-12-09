import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  CurrencySymbol,
  MovementRecord,
  MovementType,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  ShopSettings,
} from '../types/inventory';
import {
  createSeedData,
  DEFAULT_SETTINGS,
  generateId,
  readLegacyLocalStorage,
} from './inventoryStorage';

export class InventoryValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InventoryValidationError';
  }
}

const VALID_CATEGORIES = new Set<string>([
  ...PRODUCT_CATEGORIES,
  'Pens & Writing',
  'Art & Drafting',
  'Desk & Office',
  'Filing & Folders',
]);

function isPermissionOrConfigError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes('permission') ||
    msg.includes('insufficient') ||
    msg.includes('unauthenticated') ||
    msg.includes('invalid-argument')
  );
}

async function assertVerifiedUser(uid: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid) {
    throw new InventoryValidationError(
      'Your authentication session is no longer active. Please sign in again.'
    );
  }

  let tokenResult = await currentUser.getIdTokenResult();
  if (tokenResult.claims.email_verified !== true) {
    await currentUser.reload();
    tokenResult = await currentUser.getIdTokenResult(true);
  }

  if (tokenResult.claims.email_verified !== true) {
    throw new InventoryValidationError(
      'Your email address is not verified yet. Please verify your email and try again.'
    );
  }
}

function toIsoString(value: unknown, fallback = new Date().toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return fallback;
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : generateId(prefix);
}

function sanitizeSku(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

function sanitizeCategory(raw: string): ProductCategory {
  if (VALID_CATEGORIES.has(raw)) {
    return raw as ProductCategory;
  }
  return 'Notebooks & Paper';
}

function sanitizeCurrency(raw: unknown): CurrencySymbol {
  if (raw === '$' || raw === '€' || raw === '₹') {
    return raw;
  }
  return DEFAULT_SETTINGS.currencySymbol;
}

function normalizeProductDoc(
  id: string,
  data: Record<string, unknown>
): Product {
  const createdAt = toIsoString(data.createdAt);
  const updatedAt = toIsoString(data.updatedAt, createdAt);
  const imageStr = typeof data.imageUrl === 'string' ? data.imageUrl.trim() : '';

  return {
    id,
    name: typeof data.name === 'string' ? data.name : 'Unnamed Product',
    sku: typeof data.sku === 'string' ? data.sku : '',
    category: sanitizeCategory(
      typeof data.category === 'string' ? data.category : ''
    ),
    stock: typeof data.stock === 'number' ? data.stock : 0,
    reorderLevel:
      typeof data.reorderLevel === 'number' ? data.reorderLevel : 5,
    unitPrice: typeof data.unitPrice === 'number' ? data.unitPrice : 0,
    imageUrl: imageStr ? imageStr : undefined,
    createdAt,
    updatedAt,
  };
}

function normalizeMovementDoc(
  id: string,
  data: Record<string, unknown>
): MovementRecord {
  const timestamp =
    typeof data.timestamp === 'string' && data.timestamp.trim()
      ? data.timestamp
      : toIsoString(data.createdAt);

  return {
    id,
    productId: typeof data.productId === 'string' ? data.productId : '',
    productName: typeof data.productName === 'string' ? data.productName : '',
    sku: typeof data.sku === 'string' ? data.sku : '',
    type: data.type === 'in' ? 'in' : 'out',
    quantity: typeof data.quantity === 'number' ? data.quantity : 0,
    previousStock:
      typeof data.previousStock === 'number' ? data.previousStock : 0,
    resultingStock:
      typeof data.resultingStock === 'number' ? data.resultingStock : 0,
    note: typeof data.note === 'string' ? data.note : '',
    timestamp,
  };
}

export function subscribeInventory(
  uid: string,
  callbacks: {
    onProducts: (products: Product[]) => void;
    onMovements: (movements: MovementRecord[]) => void;
    onSettings: (settings: ShopSettings) => void;
    onError: (message: string) => void;
  }
): () => void {
  const productsQuery = query(
    collection(db, 'products'),
    where('ownerId', '==', uid),
    limit(200)
  );

  const movementsQuery = query(
    collection(db, 'movements'),
    where('ownerId', '==', uid),
    limit(300)
  );

  const settingsRef = doc(db, 'shopSettings', uid);

  const unsubProducts = onSnapshot(
    productsQuery,
    (snap) => {
      const items = snap.docs
        .map((d) =>
          normalizeProductDoc(
            d.id,
            d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>
          )
        )
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      callbacks.onProducts(items);
    },
    (error) => {
      callbacks.onError('Failed to sync products from Firestore.');
      handleFirestoreError(error, OperationType.LIST, 'products');
    }
  );

  const unsubMovements = onSnapshot(
    movementsQuery,
    (snap) => {
      const items = snap.docs
        .map((d) =>
          normalizeMovementDoc(
            d.id,
            d.data({ serverTimestamps: 'estimate' }) as Record<string, unknown>
          )
        )
        .sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      callbacks.onMovements(items);
    },
    (error) => {
      callbacks.onError('Failed to sync movement history from Firestore.');
      handleFirestoreError(error, OperationType.LIST, 'movements');
    }
  );

  const unsubSettings = onSnapshot(
    settingsRef,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data({ serverTimestamps: 'estimate' }) as Record<
        string,
        unknown
      >;
      callbacks.onSettings({
        shopName:
          typeof d.shopName === 'string' && d.shopName.trim()
            ? d.shopName.trim()
            : DEFAULT_SETTINGS.shopName,
        currencySymbol: sanitizeCurrency(d.currencySymbol),
        defaultReorderLevel:
          typeof d.defaultReorderLevel === 'number' &&
          Number.isInteger(d.defaultReorderLevel) &&
          d.defaultReorderLevel >= 0
            ? d.defaultReorderLevel
            : DEFAULT_SETTINGS.defaultReorderLevel,
      });
    },
    (error) => {
      callbacks.onError('Failed to sync store preferences.');
      handleFirestoreError(error, OperationType.GET, `shopSettings/${uid}`);
    }
  );

  return () => {
    unsubProducts();
    unsubMovements();
    unsubSettings();
  };
}

export async function initializeUserStoreIfNeeded(uid: string): Promise<boolean> {
  const settingsRef = doc(db, 'shopSettings', uid);
  let settingsSnap;
  try {
    settingsSnap = await getDoc(settingsRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `shopSettings/${uid}`);
  }

  if (settingsSnap.exists()) {
    return false;
  }

  const { inventory: legacyInventory, settings: legacySettings } =
    readLegacyLocalStorage();

  // Check if any products already exist for this user before migrating
  let existingProductSnap;
  try {
    existingProductSnap = await getDocs(
      query(collection(db, 'products'), where('ownerId', '==', uid), limit(1))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }

  const resolvedSettings: ShopSettings = legacySettings ?? DEFAULT_SETTINGS;
  const batch = writeBatch(db);

  batch.set(settingsRef, {
    ownerId: uid,
    shopName: resolvedSettings.shopName.trim().slice(0, 80) || DEFAULT_SETTINGS.shopName,
    currencySymbol: sanitizeCurrency(resolvedSettings.currencySymbol),
    defaultReorderLevel: Math.max(
      0,
      Math.floor(resolvedSettings.defaultReorderLevel)
    ),
    initialized: true,
    updatedAt: serverTimestamp(),
  });

  let migratedRecords = false;

  const alreadyMigratedLocal = (() => {
    try {
      return Boolean(window.localStorage.getItem('stockpilot_local_migrated_uid'));
    } catch {
      return false;
    }
  })();

  if (
    !alreadyMigratedLocal &&
    existingProductSnap.empty &&
    legacyInventory &&
    legacyInventory.products.length > 0
  ) {
    const usedSkus = new Set<string>();
    const migratedProductIdMap = new Map<string, string>();

    for (const rawProduct of legacyInventory.products.slice(0, 120)) {
      const sku = sanitizeSku(rawProduct.sku || '');
      if (!sku || usedSkus.has(sku)) continue;
      usedSkus.add(sku);

      const name = (rawProduct.name || '').trim().slice(0, 120);
      if (name.length < 2) continue;

      const productId = generateId('prod');
      migratedProductIdMap.set(rawProduct.id, productId);

      const stock = Math.max(0, Math.floor(Number(rawProduct.stock) || 0));
      const reorderLevel = Math.max(
        0,
        Math.floor(Number(rawProduct.reorderLevel) || 0)
      );
      const unitPrice = Math.max(0, Number(rawProduct.unitPrice) || 0);
      const imageUrl = (rawProduct.imageUrl ?? '').trim().slice(0, 500);

      batch.set(doc(db, 'products', productId), {
        ownerId: uid,
        name,
        sku,
        category: sanitizeCategory(rawProduct.category),
        stock,
        reorderLevel,
        unitPrice,
        imageUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'skuLocks', `${uid}__${sku}`), {
        ownerId: uid,
        productId,
        sku,
        createdAt: serverTimestamp(),
      });

      migratedRecords = true;
    }

    for (const rawMov of legacyInventory.movements.slice(0, 150)) {
      const mappedProductId = migratedProductIdMap.get(rawMov.productId);
      if (!mappedProductId) continue;

      const sku = sanitizeSku(rawMov.sku || '');
      const productName = (rawMov.productName || '').trim().slice(0, 120);
      if (!sku || productName.length < 2) continue;

      const type: MovementType = rawMov.type === 'in' ? 'in' : 'out';
      const quantity = Math.max(1, Math.floor(Number(rawMov.quantity) || 0));
      const previousStock = Math.max(
        0,
        Math.floor(Number(rawMov.previousStock) || 0)
      );
      const resultingStock =
        type === 'in' ? previousStock + quantity : previousStock - quantity;

      if (resultingStock < 0) continue;

      const movId = generateId('mov');
      const timestamp =
        typeof rawMov.timestamp === 'string' &&
        rawMov.timestamp.length >= 10 &&
        rawMov.timestamp.length <= 40
          ? rawMov.timestamp
          : new Date().toISOString();

      batch.set(doc(db, 'movements', movId), {
        ownerId: uid,
        productId: mappedProductId,
        productName,
        sku,
        type,
        quantity,
        previousStock,
        resultingStock,
        note: (rawMov.note ?? '').trim().slice(0, 240),
        timestamp,
        createdAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    if (migratedRecords) {
      try {
        window.localStorage.setItem('stockpilot_local_migrated_uid', uid);
      } catch {
        // Ignore localStorage write errors
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'shopSettings');
  }

  return migratedRecords;
}

export async function createProductInFirestore(
  uid: string,
  input: {
    name: string;
    sku: string;
    category: ProductCategory;
    stock: number;
    reorderLevel: number;
    unitPrice: number;
    imageUrl?: string;
  }
): Promise<Product> {
  await assertVerifiedUser(uid);

  const name = input.name.trim();
  const sku = sanitizeSku(input.sku);
  const imageUrl = (input.imageUrl ?? '').trim();

  if (name.length < 2 || name.length > 120) {
    throw new InventoryValidationError(
      'Product name must be between 2 and 120 characters.'
    );
  }
  if (!sku || sku.length > 32) {
    throw new InventoryValidationError('A valid uppercase SKU is required.');
  }
  if (!Number.isInteger(input.stock) || input.stock < 0) {
    throw new InventoryValidationError(
      'Stock quantity must be a whole number of 0 or greater.'
    );
  }
  if (!Number.isInteger(input.reorderLevel) || input.reorderLevel < 0) {
    throw new InventoryValidationError(
      'Reorder level must be a whole number of 0 or greater.'
    );
  }
  if (!Number.isFinite(input.unitPrice) || input.unitPrice < 0) {
    throw new InventoryValidationError('Unit price must be 0 or greater.');
  }
  if (imageUrl.length > 500) {
    throw new InventoryValidationError(
      'Custom image URL must be 500 characters or fewer.'
    );
  }

  const productId = generateId('prod');
  const productRef = doc(db, 'products', productId);
  const skuLockRef = doc(db, 'skuLocks', `${uid}__${sku}`);
  const nowIso = new Date().toISOString();

  try {
    await runTransaction(db, async (tx) => {
      const existingLock = await tx.get(skuLockRef);
      if (existingLock.exists()) {
        throw new InventoryValidationError(
          `Duplicate SKU: "${sku}" already exists in your catalog.`
        );
      }

      tx.set(productRef, {
        ownerId: uid,
        name,
        sku,
        category: sanitizeCategory(input.category),
        stock: input.stock,
        reorderLevel: input.reorderLevel,
        unitPrice: input.unitPrice,
        imageUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(skuLockRef, {
        ownerId: uid,
        productId,
        sku,
        createdAt: serverTimestamp(),
      });

      if (input.stock > 0) {
        const movementId = generateId('mov');
        tx.set(doc(db, 'movements', movementId), {
          ownerId: uid,
          productId,
          productName: name,
          sku,
          type: 'in',
          quantity: input.stock,
          previousStock: 0,
          resultingStock: input.stock,
          note: 'Initial stock added with product creation',
          timestamp: nowIso,
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof InventoryValidationError) {
      throw error;
    }
    if (isPermissionOrConfigError(error)) {
      handleFirestoreError(error, OperationType.CREATE, `products/${productId}`);
    }
    throw error;
  }

  return {
    id: productId,
    name,
    sku,
    category: sanitizeCategory(input.category),
    stock: input.stock,
    reorderLevel: input.reorderLevel,
    unitPrice: input.unitPrice,
    imageUrl: imageUrl || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function updateProductInFirestore(
  uid: string,
  productId: string,
  input: {
    name: string;
    sku: string;
    category: ProductCategory;
    reorderLevel: number;
    unitPrice: number;
    imageUrl?: string;
  }
): Promise<void> {
  await assertVerifiedUser(uid);

  const name = input.name.trim();
  const nextSku = sanitizeSku(input.sku);
  const imageUrl = (input.imageUrl ?? '').trim();

  if (name.length < 2 || name.length > 120) {
    throw new InventoryValidationError(
      'Product name must be between 2 and 120 characters.'
    );
  }
  if (!nextSku || nextSku.length > 32) {
    throw new InventoryValidationError('A valid uppercase SKU is required.');
  }
  if (!Number.isInteger(input.reorderLevel) || input.reorderLevel < 0) {
    throw new InventoryValidationError(
      'Reorder level must be a whole number of 0 or greater.'
    );
  }
  if (!Number.isFinite(input.unitPrice) || input.unitPrice < 0) {
    throw new InventoryValidationError('Unit price must be 0 or greater.');
  }
  if (imageUrl.length > 500) {
    throw new InventoryValidationError(
      'Custom image URL must be 500 characters or fewer.'
    );
  }

  const productRef = doc(db, 'products', productId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new InventoryValidationError('Product could not be found.');
      }
      const existingData = snap.data() as Record<string, unknown>;
      const oldSku = String(existingData.sku ?? '');

      if (nextSku !== oldSku) {
        const newLockRef = doc(db, 'skuLocks', `${uid}__${nextSku}`);
        const newLockSnap = await tx.get(newLockRef);
        if (newLockSnap.exists()) {
          throw new InventoryValidationError(
            `Duplicate SKU: "${nextSku}" is already assigned to another product.`
          );
        }

        if (oldSku) {
          tx.delete(doc(db, 'skuLocks', `${uid}__${oldSku}`));
        }
        tx.set(newLockRef, {
          ownerId: uid,
          productId,
          sku: nextSku,
          createdAt: serverTimestamp(),
        });
      }

      const updatePayload: Record<string, unknown> = {
        name,
        category: sanitizeCategory(input.category),
        reorderLevel: input.reorderLevel,
        unitPrice: input.unitPrice,
        imageUrl,
        updatedAt: serverTimestamp(),
      };
      if (nextSku !== oldSku) {
        updatePayload.sku = nextSku;
      }

      tx.update(productRef, updatePayload);
    });
  } catch (error) {
    if (error instanceof InventoryValidationError) {
      throw error;
    }
    if (isPermissionOrConfigError(error)) {
      handleFirestoreError(error, OperationType.UPDATE, `products/${productId}`);
    }
    throw error;
  }
}

export async function deleteProductInFirestore(
  uid: string,
  product: Product
): Promise<void> {
  await assertVerifiedUser(uid);

  const productRef = doc(db, 'products', product.id);
  const skuLockRef = doc(db, 'skuLocks', `${uid}__${product.sku}`);

  try {
    await runTransaction(db, async (tx) => {
      const lockSnap = await tx.get(skuLockRef);
      if (lockSnap.exists()) {
        tx.delete(skuLockRef);
      }
      tx.delete(productRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
  }
}

export async function recordStockMovementInFirestore(
  uid: string,
  input: {
    productId: string;
    type: MovementType;
    quantity: number;
    note: string;
  }
): Promise<{
  resultingStock: number;
  lowStockTriggered: boolean;
  productName: string;
  sku: string;
}> {
  await assertVerifiedUser(uid);

  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    throw new InventoryValidationError(
      'Quantity must be a whole number greater than 0.'
    );
  }

  const productRef = doc(db, 'products', input.productId);
  const movementId = generateId('mov');
  const movementRef = doc(db, 'movements', movementId);
  const cleanNote = (
    input.note.trim() ||
    (input.type === 'in' ? 'Stock restocked' : 'Counter sale')
  ).slice(0, 240);

  try {
    return await runTransaction(db, async (tx) => {
      const productSnap = await tx.get(productRef);
      if (!productSnap.exists()) {
        throw new InventoryValidationError(
          'Selected product no longer exists.'
        );
      }

      const data = productSnap.data() as Record<string, unknown>;
      const previousStock =
        typeof data.stock === 'number' ? data.stock : Number(data.stock ?? 0);
      const reorderLevel =
        typeof data.reorderLevel === 'number' ? data.reorderLevel : 0;
      const productName = String(data.name ?? 'Product');
      const sku = String(data.sku ?? '');

      if (input.type === 'out' && input.quantity > previousStock) {
        throw new InventoryValidationError(
          `Insufficient Stock: Cannot sell ${input.quantity} units of ${productName} (${sku}). Only ${previousStock} available in stock.`
        );
      }

      const resultingStock =
        input.type === 'in'
          ? previousStock + input.quantity
          : previousStock - input.quantity;

      if (resultingStock < 0) {
        throw new InventoryValidationError(
          'Transaction rejected: resulting stock cannot be negative.'
        );
      }

      tx.update(productRef, {
        stock: resultingStock,
        updatedAt: serverTimestamp(),
      });

      tx.set(movementRef, {
        ownerId: uid,
        productId: productSnap.id,
        productName,
        sku,
        type: input.type,
        quantity: input.quantity,
        previousStock,
        resultingStock,
        note: cleanNote,
        timestamp: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });

      return {
        resultingStock,
        lowStockTriggered: resultingStock <= reorderLevel,
        productName,
        sku,
      };
    });
  } catch (error) {
    if (error instanceof InventoryValidationError) {
      throw error;
    }
    if (isPermissionOrConfigError(error)) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `products/${input.productId}`
      );
    }
    throw error;
  }
}

export async function updateShopSettingsInFirestore(
  uid: string,
  next: ShopSettings
): Promise<void> {
  await assertVerifiedUser(uid);

  const settingsRef = doc(db, 'shopSettings', uid);
  const shopName = next.shopName.trim().slice(0, 80) || DEFAULT_SETTINGS.shopName;
  const defaultReorderLevel = Math.max(
    0,
    Math.floor(Number(next.defaultReorderLevel) || 0)
  );

  try {
    await setDoc(
      settingsRef,
      {
        ownerId: uid,
        shopName,
        currencySymbol: sanitizeCurrency(next.currencySymbol),
        defaultReorderLevel,
        initialized: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `shopSettings/${uid}`);
  }
}

export async function resetToSampleDataInFirestore(uid: string): Promise<void> {
  await assertVerifiedUser(uid);

  try {
    const [prodSnap, movSnap, lockSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'movements'), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, 'skuLocks'), where('ownerId', '==', uid), limit(300))),
    ]);

    const deleteDocs = [...movSnap.docs, ...lockSnap.docs, ...prodSnap.docs];
    // Delete in chunks of 400 to stay well under Firestore 500-op batch limit
    for (let i = 0; i < deleteDocs.length; i += 400) {
      const deleteBatch = writeBatch(db);
      for (const d of deleteDocs.slice(i, i + 400)) {
        deleteBatch.delete(d.ref);
      }
      await deleteBatch.commit();
    }

    const seed = createSeedData();
    const seedBatch = writeBatch(db);
    const seedProductIdMap = new Map<string, string>();

    for (const p of seed.products) {
      const newProductId = generateId('prod');
      seedProductIdMap.set(p.id, newProductId);

      seedBatch.set(doc(db, 'products', newProductId), {
        ownerId: uid,
        name: p.name,
        sku: p.sku,
        category: p.category,
        stock: p.stock,
        reorderLevel: p.reorderLevel,
        unitPrice: p.unitPrice,
        imageUrl: p.imageUrl ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      seedBatch.set(doc(db, 'skuLocks', `${uid}__${p.sku}`), {
        ownerId: uid,
        productId: newProductId,
        sku: p.sku,
        createdAt: serverTimestamp(),
      });
    }

    for (const m of seed.movements) {
      const mappedProductId = seedProductIdMap.get(m.productId);
      if (!mappedProductId) continue;

      const newMovementId = generateId('mov');
      seedBatch.set(doc(db, 'movements', newMovementId), {
        ownerId: uid,
        productId: mappedProductId,
        productName: m.productName,
        sku: m.sku,
        type: m.type,
        quantity: m.quantity,
        previousStock: m.previousStock,
        resultingStock: m.resultingStock,
        note: m.note,
        timestamp: m.timestamp,
        createdAt: serverTimestamp(),
      });
    }

    await seedBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}
