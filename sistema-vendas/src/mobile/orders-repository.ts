// src/mobile/orders-repository.ts
//
// Repositório de pedidos rodando diretamente sobre o SQLite local (local.db)
// via @capawesome/capacitor-libsql. Reutiliza as regras puras de
// `src/lib/pricing-core.ts` e `src/lib/delivery-date.ts`.

import { parseDeliveryDate } from "@/lib/delivery-date";
import {
  findInsufficientStock,
  priceOrderItems,
  PricingError,
  summarizeOrder,
  type OrderItemInput,
  type PricedOrderItem,
  type PricingContext,
  type PricingProduct,
  type QuantityDiscountRule,
} from "@/lib/pricing-core";
import type { LocalDatabaseHandle } from "./local-db";
import { isDeviceOnline } from "./local-db";
import {
  claimPendingOfflineOrders,
  markOfflineOrderError,
  markOfflineOrderSynced,
  requeueOfflineOrder,
} from "./offline-orders-queue";

export type LocalCustomerOption = { id: string; name: string; locationId: string };
export type LocalProductOption = {
  id: string;
  name: string;
  unit: string;
  purchaseUnit: string | null;
  unitsPerPurchaseUnit: number | null;
};
export type LocalSellerProfile = {
  defaultMarginPercent: number;
  minMarginPercent: number;
  maxMarginPercent: number;
  allowOrderMarginChange: boolean;
  active: boolean;
};

function generateId(prefix: string): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return `${prefix}_${cryptoApi.randomUUID().replace(/-/g, "")}`;
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function placeholders(count: number): string {
  return Array.from({ length: count }, () => "?").join(", ");
}

function toBool(value: unknown): boolean {
  return value === 1 || value === true || value === "1" || value === "true";
}

export async function loadNewOrderFormData(
  db: LocalDatabaseHandle,
  sellerId: string,
): Promise<{
  sellerProfile: LocalSellerProfile | null;
  customers: LocalCustomerOption[];
  products: LocalProductOption[];
}> {
  const [profileRes, customersRes, productsRes] = await Promise.all([
    db.queryCatalog(
      `SELECT defaultMarginPercent, minMarginPercent, maxMarginPercent, allowOrderMarginChange, active
       FROM SellerProfile WHERE sellerId = ? LIMIT 1`,
      [sellerId],
    ),
    db.queryCatalog(`SELECT id, name, locationId FROM Customer ORDER BY name ASC`),
    db.queryCatalog(
      `SELECT id, name, unit, purchaseUnit, unitsPerPurchaseUnit
       FROM Product WHERE active = 1 ORDER BY name ASC`,
    ),
  ]);

  const profileRow = profileRes.rows[0];
  const sellerProfile: LocalSellerProfile | null = profileRow
    ? {
        defaultMarginPercent: Number(profileRow[0]),
        minMarginPercent: Number(profileRow[1]),
        maxMarginPercent: Number(profileRow[2]),
        allowOrderMarginChange: toBool(profileRow[3]),
        active: toBool(profileRow[4]),
      }
    : null;

  const customers = customersRes.rows.map((row) => ({
    id: String(row[0]),
    name: String(row[1]),
    locationId: String(row[2]),
  }));

  const products = productsRes.rows.map((row) => ({
    id: String(row[0]),
    name: String(row[1]),
    unit: String(row[2]),
    purchaseUnit: row[3] === null ? null : String(row[3]),
    unitsPerPurchaseUnit: row[4] === null ? null : Number(row[4]),
  }));

  return { sellerProfile, customers, products };
}

async function buildPricingContext(
  db: LocalDatabaseHandle,
  sellerId: string,
  customerId: string,
  productIds: string[],
): Promise<PricingContext> {
  const uniqueIds = [...new Set(productIds)];
  const inClause = placeholders(uniqueIds.length);

  const [customerRes, profileRes, productsRes, discountsRes, movementsRes] = await Promise.all([
    db.queryCatalog(`SELECT id, locationId FROM Customer WHERE id = ? LIMIT 1`, [customerId]),
    db.queryCatalog(
      `SELECT defaultMarginPercent, minMarginPercent, maxMarginPercent, allowOrderMarginChange, active
       FROM SellerProfile WHERE sellerId = ? LIMIT 1`,
      [sellerId],
    ),
    uniqueIds.length > 0
      ? db.queryCatalog(
          `SELECT id, name, active, categoryId, unit, purchaseUnit, unitsPerPurchaseUnit
           FROM Product WHERE id IN (${inClause})`,
          uniqueIds,
        )
      : Promise.resolve({ rows: [] }),
    db.queryCatalog(
      `SELECT categoryId, productId, baseUnit, unit, minQuantity, maxQuantity, discountPercent
       FROM QuantityDiscount WHERE sellerId = ? AND active = 1`,
      [sellerId],
    ),
    uniqueIds.length > 0
      ? db.queryTenant(
          `SELECT productId, type, quantity FROM StockMovement WHERE productId IN (${inClause})`,
          uniqueIds,
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const customerRow = customerRes.rows[0];
  const customer = customerRow
    ? { id: String(customerRow[0]), locationId: String(customerRow[1]) }
    : null;

  const profileRow = profileRes.rows[0];
  const sellerProfile = profileRow
    ? {
        defaultMarginPercent: Number(profileRow[0]),
        minMarginPercent: Number(profileRow[1]),
        maxMarginPercent: Number(profileRow[2]),
        allowOrderMarginChange: toBool(profileRow[3]),
        active: toBool(profileRow[4]),
      }
    : null;

  const products = new Map<string, PricingProduct>();
  for (const row of productsRes.rows) {
    products.set(String(row[0]), {
      id: String(row[0]),
      name: String(row[1]),
      active: toBool(row[2]),
      categoryId: String(row[3]),
      unit: String(row[4]),
      purchaseUnit: row[5] === null ? null : String(row[5]),
      unitsPerPurchaseUnit: row[6] === null ? null : Number(row[6]),
    });
  }

  const basePrices = new Map<string, { price: number; active: boolean }>();
  if (customer && uniqueIds.length > 0) {
    const bpRes = await db.queryCatalog(
      `SELECT productId, price, active
       FROM BasePrice
       WHERE locationId = ? AND productId IN (${inClause})`,
      [customer.locationId, ...uniqueIds],
    );
    for (const row of bpRes.rows) {
      basePrices.set(`${String(row[0])}:${customer.locationId}`, {
        price: Number(row[1]),
        active: toBool(row[2]),
      });
    }
  }

  const quantityDiscountRules: QuantityDiscountRule[] = discountsRes.rows.map((row) => ({
    categoryId: row[0] === null ? null : String(row[0]),
    productId: row[1] === null ? null : String(row[1]),
    baseUnit: row[2] === null ? null : String(row[2]),
    unit: row[3] === null ? null : String(row[3]),
    minQuantity: Number(row[4]),
    maxQuantity: row[5] === null ? null : Number(row[5]),
    discountPercent: Number(row[6]),
  }));

  const stockByProduct = new Map<string, number>();
  for (const row of movementsRes.rows) {
    const pid = String(row[0]);
    const type = String(row[1]);
    const qty = Number(row[2]);
    const current = stockByProduct.get(pid) ?? 0;
    stockByProduct.set(pid, type === "OUT" ? current - qty : current + qty);
  }

  return {
    customer,
    sellerProfile,
    products,
    getBasePrice: (productId, locationId) => basePrices.get(`${productId}:${locationId}`) ?? null,
    quantityDiscountRules,
    stockByProduct,
  };
}

export async function calculateOrderItemsFromLocalDb(
  db: LocalDatabaseHandle,
  sellerId: string,
  customerId: string,
  items: OrderItemInput[],
): Promise<PricedOrderItem[]> {
  const ctx = await buildPricingContext(
    db,
    sellerId,
    customerId,
    items.map((item) => item.productId),
  );
  return priceOrderItems(ctx, items);
}

export async function calculateSingleItemFromLocalDb(
  db: LocalDatabaseHandle,
  sellerId: string,
  input: {
    customerId: string;
    productId: string;
    quantity: number;
    enteredUnit?: string;
    marginPercent?: number;
    finalUnitPrice?: number;
    discountItems?: Array<Pick<OrderItemInput, "productId" | "quantity" | "enteredUnit">>;
  },
): Promise<PricedOrderItem> {
  const target: OrderItemInput = {
    productId: input.productId,
    quantity: input.quantity,
    enteredUnit: input.enteredUnit,
    marginPercent: input.marginPercent,
    finalUnitPrice: input.finalUnitPrice,
  };
  const all = await calculateOrderItemsFromLocalDb(db, sellerId, input.customerId, [
    ...(input.discountItems ?? []),
    target,
  ]);
  return all[all.length - 1];
}

export async function createOrderInLocalDb(
  db: LocalDatabaseHandle,
  sellerId: string,
  input: {
    customerId: string;
    offlineSyncId?: string;
    notes?: string;
    deliveryDate?: string | null;
    items: OrderItemInput[];
  },
): Promise<{ success?: true; orderId?: string; error?: string }> {
  const parsedDeliveryDate = parseDeliveryDate(input.deliveryDate);
  if (!parsedDeliveryDate.ok) {
    return { error: parsedDeliveryDate.error };
  }

  if (input.offlineSyncId) {
    const existing = await db.queryTenant(
      `SELECT id, sellerId FROM "Order" WHERE offlineSyncId = ? LIMIT 1`,
      [input.offlineSyncId],
    );
    if (existing.rows.length > 0) {
      if (String(existing.rows[0][1]) !== sellerId) {
        return { error: "Não autorizado." };
      }
      return { success: true, orderId: String(existing.rows[0][0]) };
    }
  }

  let calculatedItems: PricedOrderItem[];
  try {
    calculatedItems = await calculateOrderItemsFromLocalDb(
      db,
      sellerId,
      input.customerId,
      input.items,
    );
  } catch (error) {
    if (error instanceof PricingError) return { error: error.message };
    throw error;
  }

  const insufficient = findInsufficientStock(calculatedItems);
  if (insufficient) {
    return {
      error: `Estoque insuficiente para ${insufficient.productName} (disponível: ${insufficient.availableStock}).`,
    };
  }

  // Regra de inadimplência (mesma do servidor): não cria nova venda se
  // houver pedido anterior em aberto sem prorrogação válida.
  const prevOrdersRes = await db.queryTenant(
    `SELECT o.id, o.total, o.paymentTermsApprovedAt, o.paymentDueAt,
            COALESCE(SUM(CASE WHEN p.status = 'PAID' THEN p.amount ELSE 0 END), 0) AS paid
     FROM "Order" o
     LEFT JOIN Payment p ON p.orderId = o.id
     WHERE o.customerId = ? AND o.status != 'CANCELLED'
     GROUP BY o.id`,
    [input.customerId],
  );
  const nowMs = Date.now();
  for (const row of prevOrdersRes.rows) {
    const orderTotal = Number(row[1]);
    const paid = Number(row[4]);
    const balance = Math.round((orderTotal - paid) * 100) / 100;
    const approvedAt = row[2];
    const dueAtMs = row[3] ? Date.parse(String(row[3])) : NaN;
    const hasExtension = approvedAt !== null && Number.isFinite(dueAtMs) && dueAtMs > nowMs;
    if (balance > 0 && !hasExtension) {
      const id = String(row[0]);
      return {
        error: `O pedido #${id.slice(-6).toUpperCase()} possui saldo pendente. Registre o recebimento no histórico do cliente antes de criar outra venda.`,
      };
    }
  }

  const summary = summarizeOrder(calculatedItems);
  const orderId = generateId("ord");
  const nowIso = new Date().toISOString();
  const deliveryDateIso = parsedDeliveryDate.date ? parsedDeliveryDate.date.toISOString() : null;

  const statements: string[] = [];
  const values: Array<Array<string | number | null>> = [];

  statements.push(
    `INSERT INTO "Order" (
       id, customerId, sellerId, status, defaultMarginPercent, appliedMarginPercent,
       subtotal, discount, total, notes, deliveryDate, offlineSyncId, createdAt, updatedAt
     ) VALUES (?, ?, ?, 'CONFIRMED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  values.push([
    orderId,
    input.customerId,
    sellerId,
    summary.defaultMarginPercent,
    summary.appliedMarginPercent,
    summary.subtotal,
    summary.discount,
    summary.total,
    input.notes?.trim() || null,
    deliveryDateIso,
    input.offlineSyncId ?? null,
    nowIso,
    nowIso,
  ]);

  for (const item of calculatedItems) {
    statements.push(
      `INSERT INTO OrderItem (
         id, orderId, productId, quantity, enteredQuantity, enteredUnit,
         checkedForDelivery, basePrice, marginPercent, quantityDiscountPercent,
         unitPrice, total, createdAt
       ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
    );
    values.push([
      generateId("oi"),
      orderId,
      item.productId,
      item.stockQuantity,
      item.enteredQuantity,
      item.enteredUnit,
      item.basePrice,
      item.marginPercent,
      item.discountPercent,
      item.unitPrice,
      item.total,
      nowIso,
    ]);

    statements.push(
      `INSERT INTO StockMovement (
         id, productId, userId, orderId, type, quantity, reason, createdAt
       ) VALUES (?, ?, ?, ?, 'OUT', ?, ?, ?)`,
    );
    values.push([
      generateId("stk"),
      item.productId,
      sellerId,
      orderId,
      item.stockQuantity,
      `Venda - pedido ${orderId}`,
      nowIso,
    ]);
  }

  statements.push(
    `INSERT INTO Delivery (id, orderId, status, createdAt, updatedAt)
     VALUES (?, ?, 'ASSIGNED', ?, ?)`,
  );
  values.push([generateId("del"), orderId, nowIso, nowIso]);

  statements.push(
    `INSERT INTO AuditLog (id, userId, action, entity, entityId, metadata, createdAt)
     VALUES (?, ?, 'CREATE_ORDER', 'Order', ?, ?, ?)`,
  );
  values.push([
    generateId("aud"),
    sellerId,
    orderId,
    JSON.stringify({
      total: summary.total,
      itemCount: calculatedItems.length,
      deliveryDate: deliveryDateIso,
    }),
    nowIso,
  ]);

  await db.executeBatchTenant(statements, values);
  return { success: true, orderId };
}

export type LocalOrderSummary = {
  id: string;
  customerName: string;
  status: string;
  total: number;
  deliveryDate: string | null;
  createdAt: string;
};

export async function listLocalOrders(
  db: LocalDatabaseHandle,
  sellerId: string,
): Promise<LocalOrderSummary[]> {
  const { rows } = await db.queryTenant(
    `SELECT o.id, COALESCE(c.name, o.customerId), o.status, o.total, o.deliveryDate, o.createdAt
     FROM "Order" o
     LEFT JOIN Customer c ON c.id = o.customerId
     WHERE o.sellerId = ?
     ORDER BY o.createdAt DESC
     LIMIT 20`,
    [sellerId],
  );
  return rows.map((row) => ({
    id: String(row[0]),
    customerName: String(row[1]),
    status: String(row[2]),
    total: Number(row[3]),
    deliveryDate: row[4] === null ? null : String(row[4]),
    createdAt: String(row[5]),
  }));
}

export type LocalOrderDetail = LocalOrderSummary & {
  subtotal: number;
  discount: number;
  notes: string | null;
  paidAmount: number;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    total: number;
  }>;
  payments: Array<{
    id: string;
    method: string;
    amount: number;
    status: string;
    paidAt: string | null;
  }>;
};

export async function getLocalOrderDetail(
  db: LocalDatabaseHandle,
  orderId: string,
): Promise<LocalOrderDetail | null> {
  const orderRes = await db.queryTenant(
    `SELECT o.id, COALESCE(c.name, o.customerId), o.status, o.total, o.deliveryDate,
            o.createdAt, o.subtotal, o.discount, o.notes
     FROM "Order" o
     LEFT JOIN Customer c ON c.id = o.customerId
     WHERE o.id = ? LIMIT 1`,
    [orderId],
  );
  const oRow = orderRes.rows[0];
  if (!oRow) return null;

  const [itemsRes, paymentsRes] = await Promise.all([
    db.queryTenant(
      `SELECT oi.id, COALESCE(p.name, oi.productId),
              COALESCE(oi.enteredQuantity, oi.quantity),
              COALESCE(oi.enteredUnit, p.unit, 'UN'),
              oi.unitPrice, oi.total
       FROM OrderItem oi
       LEFT JOIN Product p ON p.id = oi.productId
       WHERE oi.orderId = ?`,
      [orderId],
    ),
    db.queryTenant(
      `SELECT id, method, amount, status, paidAt FROM Payment WHERE orderId = ? ORDER BY paidAt DESC`,
      [orderId],
    ),
  ]);

  const payments = paymentsRes.rows.map((r) => ({
    id: String(r[0]),
    method: String(r[1]),
    amount: Number(r[2]),
    status: String(r[3]),
    paidAt: r[4] === null ? null : String(r[4]),
  }));

  const paidAmount = payments
    .filter((p) => p.status === "PAID")
    .reduce((sum, p) => sum + p.amount, 0);

  return {
    id: String(oRow[0]),
    customerName: String(oRow[1]),
    status: String(oRow[2]),
    total: Number(oRow[3]),
    deliveryDate: oRow[4] === null ? null : String(oRow[4]),
    createdAt: String(oRow[5]),
    subtotal: Number(oRow[6]),
    discount: Number(oRow[7]),
    notes: oRow[8] === null ? null : String(oRow[8]),
    paidAmount,
    items: itemsRes.rows.map((r) => ({
      id: String(r[0]),
      productName: String(r[1]),
      quantity: Number(r[2]),
      unit: String(r[3]),
      unitPrice: Number(r[4]),
      total: Number(r[5]),
    })),
    payments,
  };
}

export async function recordLocalPayment(
  db: LocalDatabaseHandle,
  input: {
    orderId: string;
    sellerId: string;
    method: "DINHEIRO" | "PIX" | "CARTAO" | "OUTRO";
    amount: number;
  },
) {
  const nowIso = new Date().toISOString();
  const id = generateId("pay");
  await db.executeTenant(
    `INSERT INTO Payment (id, orderId, recordedById, method, amount, status, paidAt, createdAt)
     VALUES (?, ?, ?, ?, ?, 'PAID', ?, ?)`,
    [id, input.orderId, input.sellerId, input.method, input.amount, nowIso, nowIso],
  );
  return id;
}

export type MobileSyncProgress = {
  total: number;
  synced: number;
  failed: number;
  inProgress: boolean;
};

export async function syncOfflineOrdersWithTurso(
  db: LocalDatabaseHandle,
  sellerId: string,
  onProgress?: (progress: MobileSyncProgress) => void,
): Promise<MobileSyncProgress> {
  const progress: MobileSyncProgress = { total: 0, synced: 0, failed: 0, inProgress: true };

  if (!(await isDeviceOnline())) {
    progress.inProgress = false;
    onProgress?.(progress);
    return progress;
  }

  try {
    await db.syncWithTurso();
  } catch {
    progress.inProgress = false;
    onProgress?.(progress);
    return progress;
  }

  const pending = await claimPendingOfflineOrders(db, sellerId);
  progress.total = pending.length;
  onProgress?.({ ...progress });

  for (const draft of pending) {
    try {
      const result = await createOrderInLocalDb(db, sellerId, {
        customerId: draft.customerId,
        offlineSyncId: draft.syncId,
        notes: draft.notes ?? undefined,
        deliveryDate: draft.deliveryDate,
        items: draft.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          enteredUnit: item.enteredUnit,
          finalUnitPrice: item.finalUnitPrice,
        })),
      });

      if (result.success && result.orderId) {
        await markOfflineOrderSynced(db, draft.localId, result.orderId);
        await db.syncWithTurso();
        progress.synced += 1;
      } else {
        await markOfflineOrderError(
          db,
          draft.localId,
          result.error || "Erro de validação ao criar pedido.",
        );
        progress.failed += 1;
      }
    } catch {
      await requeueOfflineOrder(
        db,
        draft.localId,
        "Falha de conexão ao sincronizar com Turso. Nova tentativa agendada.",
      );
      progress.failed += 1;
    }

    onProgress?.({ ...progress });
  }

  progress.inProgress = false;
  onProgress?.(progress);
  return progress;
}
