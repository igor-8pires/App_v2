// src/mobile/catalog-repository.ts
//
// Operações SQLite locais (local.db) para Localidades, Categorias, Clientes,
// Produtos, Preços Base, Margens e Estoque.

import type { LocalDatabaseHandle } from "./local-db";

function uid(prefix: string) {
  const c = globalThis.crypto;
  if (c?.randomUUID) return `${prefix}_${c.randomUUID().replace(/-/g, "")}`;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export type LocalLocation = {
  id: string;
  name: string;
  city: string;
  state: string;
  active: boolean;
};

export type LocalCustomer = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  locationId: string;
  locationName: string;
};

export type LocalCategory = { id: string; name: string };

export type LocalProduct = {
  id: string;
  name: string;
  sku: number | null;
  costPrice: number;
  active: boolean;
  categoryId: string;
  categoryName: string;
  unit: string;
  purchaseUnit: string | null;
  unitsPerPurchaseUnit: number | null;
};

export type LocalBasePriceRow = {
  id: string;
  productId: string;
  productName: string;
  locationId: string;
  locationName: string;
  price: number;
  active: boolean;
};

export type LocalStockRow = {
  productId: string;
  productName: string;
  unit: string;
  costPrice: number;
  stock: number;
};

export async function listLocalLocations(db: LocalDatabaseHandle): Promise<LocalLocation[]> {
  const { rows } = await db.queryCatalog(
    `SELECT id, name, city, state, active FROM Location ORDER BY name ASC`,
  );
  return rows.map((r) => ({
    id: String(r[0]),
    name: String(r[1]),
    city: String(r[2]),
    state: String(r[3]),
    active: Number(r[4]) === 1,
  }));
}

export async function createLocalLocation(
  db: LocalDatabaseHandle,
  input: { name: string; city: string; state: string },
) {
  const id = uid("loc");
  await db.executeTenant(
    `INSERT INTO Location (id, name, city, state, active) VALUES (?, ?, ?, ?, 1)`,
    [id, input.name.trim(), input.city.trim(), input.state.trim().toUpperCase()],
  );
  return id;
}

export async function listLocalCategories(db: LocalDatabaseHandle): Promise<LocalCategory[]> {
  const { rows } = await db.queryCatalog(
    `SELECT id, name FROM Category WHERE active = 1 ORDER BY name ASC`,
  );
  return rows.map((r) => ({ id: String(r[0]), name: String(r[1]) }));
}

export async function listLocalCustomers(db: LocalDatabaseHandle): Promise<LocalCustomer[]> {
  const { rows } = await db.queryCatalog(
    `SELECT c.id, c.name, c.phone, c.address, c.locationId, COALESCE(l.name, c.locationId)
     FROM Customer c
     LEFT JOIN Location l ON l.id = c.locationId
     ORDER BY c.name ASC`,
  );
  return rows.map((r) => ({
    id: String(r[0]),
    name: String(r[1]),
    phone: r[2] === null ? null : String(r[2]),
    address: r[3] === null ? null : String(r[3]),
    locationId: String(r[4]),
    locationName: String(r[5]),
  }));
}

export async function createLocalCustomer(
  db: LocalDatabaseHandle,
  input: { name: string; phone?: string; address?: string; locationId: string },
) {
  const id = uid("cust");
  await db.executeTenant(
    `INSERT INTO Customer (id, name, phone, address, locationId) VALUES (?, ?, ?, ?, ?)`,
    [id, input.name.trim(), input.phone?.trim() || null, input.address?.trim() || null, input.locationId],
  );
  return id;
}

export async function listLocalProducts(db: LocalDatabaseHandle): Promise<LocalProduct[]> {
  const { rows } = await db.queryCatalog(
    `SELECT p.id, p.name, p.sku, p.costPrice, p.active, p.categoryId,
            COALESCE(cat.name, p.categoryId), p.unit, p.purchaseUnit, p.unitsPerPurchaseUnit
     FROM Product p
     LEFT JOIN Category cat ON cat.id = p.categoryId
     ORDER BY p.name ASC`,
  );
  return rows.map((r) => ({
    id: String(r[0]),
    name: String(r[1]),
    sku: r[2] === null ? null : Number(r[2]),
    costPrice: Number(r[3]),
    active: Number(r[4]) === 1,
    categoryId: String(r[5]),
    categoryName: String(r[6]),
    unit: String(r[7]),
    purchaseUnit: r[8] === null ? null : String(r[8]),
    unitsPerPurchaseUnit: r[9] === null ? null : Number(r[9]),
  }));
}

export async function createLocalProduct(
  db: LocalDatabaseHandle,
  input: {
    name: string;
    categoryId: string;
    costPrice: number;
    unit: string;
    purchaseUnit?: string;
    unitsPerPurchaseUnit?: number;
  },
) {
  const id = uid("prod");
  const sku = Math.floor(100 + Math.random() * 90000);
  await db.executeTenant(
    `INSERT INTO Product (id, name, sku, costPrice, active, categoryId, unit, purchaseUnit, unitsPerPurchaseUnit)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    [
      id,
      input.name.trim(),
      sku,
      input.costPrice,
      input.categoryId,
      input.unit.trim() || "UN",
      input.purchaseUnit?.trim() || null,
      input.unitsPerPurchaseUnit && input.unitsPerPurchaseUnit > 0 ? input.unitsPerPurchaseUnit : null,
    ],
  );
  return id;
}

export async function listLocalBasePrices(db: LocalDatabaseHandle): Promise<LocalBasePriceRow[]> {
  const { rows } = await db.queryCatalog(
    `SELECT bp.id, bp.productId, COALESCE(p.name, bp.productId),
            bp.locationId, COALESCE(l.name, bp.locationId), bp.price, bp.active
     FROM BasePrice bp
     LEFT JOIN Product p ON p.id = bp.productId
     LEFT JOIN Location l ON l.id = bp.locationId
     ORDER BY p.name ASC, l.name ASC`,
  );
  return rows.map((r) => ({
    id: String(r[0]),
    productId: String(r[1]),
    productName: String(r[2]),
    locationId: String(r[3]),
    locationName: String(r[4]),
    price: Number(r[5]),
    active: Number(r[6]) === 1,
  }));
}

export async function upsertLocalBasePrice(
  db: LocalDatabaseHandle,
  input: { productId: string; locationId: string; price: number },
) {
  const existing = await db.queryCatalog(
    `SELECT id FROM BasePrice WHERE productId = ? AND locationId = ? LIMIT 1`,
    [input.productId, input.locationId],
  );
  if (existing.rows.length > 0) {
    await db.executeTenant(
      `UPDATE BasePrice SET price = ?, active = 1 WHERE id = ?`,
      [input.price, String(existing.rows[0][0])],
    );
    return String(existing.rows[0][0]);
  }
  const id = uid("bp");
  await db.executeTenant(
    `INSERT INTO BasePrice (id, productId, locationId, price, active) VALUES (?, ?, ?, ?, 1)`,
    [id, input.productId, input.locationId, input.price],
  );
  return id;
}

export async function updateLocalSellerMargin(
  db: LocalDatabaseHandle,
  sellerId: string,
  defaultMarginPercent: number,
) {
  await db.executeTenant(
    `UPDATE SellerProfile SET defaultMarginPercent = ? WHERE sellerId = ?`,
    [defaultMarginPercent, sellerId],
  );
}

export async function listLocalStock(db: LocalDatabaseHandle): Promise<LocalStockRow[]> {
  const { rows } = await db.queryTenant(
    `SELECT p.id, p.name, p.unit, p.costPrice,
            COALESCE(SUM(CASE WHEN sm.type = 'OUT' THEN -sm.quantity ELSE sm.quantity END), 0) AS stock
     FROM Product p
     LEFT JOIN StockMovement sm ON sm.productId = p.id
     WHERE p.active = 1
     GROUP BY p.id
     ORDER BY p.name ASC`,
  );
  return rows.map((r) => ({
    productId: String(r[0]),
    productName: String(r[1]),
    unit: String(r[2]),
    costPrice: Number(r[3]),
    stock: Number(r[4]),
  }));
}

export async function addLocalStockMovement(
  db: LocalDatabaseHandle,
  input: {
    productId: string;
    userId: string;
    type: "IN" | "ADJUSTMENT";
    quantity: number;
    reason?: string;
  },
) {
  const id = uid("stk");
  await db.executeTenant(
    `INSERT INTO StockMovement (id, productId, userId, orderId, type, quantity, reason, createdAt)
     VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`,
    [
      id,
      input.productId,
      input.userId,
      input.type,
      input.quantity,
      input.reason?.trim() || "Movimentação local",
      new Date().toISOString(),
    ],
  );
  return id;
}
