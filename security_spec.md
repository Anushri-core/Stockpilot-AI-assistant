# StockPilot AI — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Authenticated & Verified Ownership**: Every document in `/products`, `/movements`, `/skuLocks`, and `/shopSettings` belongs to a single verified Firebase Auth user (`ownerId == request.auth.uid` and `request.auth.token.email_verified == true`).
2. **Non-Negative Stock Invariant**: `Product.stock >= 0` and `Movement.resultingStock >= 0` and `Movement.previousStock >= 0` at all times. Negative inventory is rejected both client-side and in Firestore Security Rules.
3. **Atomic Stock Math Invariant**: On every `Movement` creation:
   - `quantity` is an integer `> 0`.
   - If `type == 'in'`, `resultingStock == previousStock + quantity`.
   - If `type == 'out'`, `previousStock >= quantity` and `resultingStock == previousStock - quantity`.
4. **SKU Uniqueness Invariant**: Every product creation or SKU rename must atomically verify and bind a `skuLocks/{ownerId}__{sku}` lock document using `existsAfter` / `!exists`.
5. **Immutable Audit Trail**: `Movement` records cannot be updated (`allow update: if false;`), and `Product.createdAt` and `ownerId` are immutable after creation.
6. **Strict Schema & Server Timestamps**: All collections enforce `keys().hasAll(...) && keys().hasOnly(...)`, strict string length bounds, ID regex validation (`^[a-zA-Z0-9_\-]+$`), and `request.time` validation for server timestamps.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Product Read**: `getDocs(collection(db, 'products'))` with `auth == null`.
2. **Cross-Tenant Product Read/List**: Signed-in User B querying `products` without `where('ownerId', '==', uidB)` or reading `products/prod-userA`.
3. **Unverified Email Spoof**: Signed-in user with `email_verified: false` attempting `create` on `/products/{id}`.
4. **Negative Stock Creation**: `create` on `/products/{id}` with `stock: -3`.
5. **Oversell Stock Movement**: `create` on `/movements/{id}` with `type: 'out'`, `previousStock: 2`, `quantity: 5`, `resultingStock: -3`.
6. **Falsified Movement Math**: `create` on `/movements/{id}` with `type: 'out'`, `previousStock: 10`, `quantity: 3`, `resultingStock: 9` (wrong arithmetic).
7. **Shadow / Ghost Field Injection**: `create` on `/products/{id}` adding an unexpected field `{ isAdmin: true }`.
8. **Product Create Without Atomic SKU Lock**: `create` on `/products/{id}` without creating `/skuLocks/{uid}__{sku}` in the same transaction.
9. **Identity Spoofing**: `create` on `/products/{id}` as User A with `ownerId: userB_uid`.
10. **Immutable Field Tampering**: `update` on `/products/{id}` attempting to modify `createdAt` or `ownerId`.
11. **Movement History Tampering**: `update` on `/movements/{id}` changing `quantity` or `resultingStock`.
12. **Resource Exhaustion / ID Poisoning**: `create` on `/products/{1500-char-id}` or `name` exceeding 120 characters or `sku` containing lowercase/spaces (`"nb 001"`).
