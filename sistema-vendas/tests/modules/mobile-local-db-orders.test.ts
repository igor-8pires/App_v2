/** @jest-environment node */

import { describe, it, expect, beforeEach, jest } from "@jest/globals";
import { createClient, type Client } from "@libsql/client";
import type { LocalSqlDriver, Value } from "@/mobile/libsql-driver";
import { DEFAULT_LOCAL_SELLER_ID, LocalDatabaseHandle } from "@/mobile/local-db";
import {
  countPendingOfflineOrders,
  enqueueOfflineOrder,
  listOfflineOrders,
} from "@/mobile/offline-orders-queue";
import {
  calculateOrderItemsFromLocalDb,
  createOrderInLocalDb,
  listLocalOrders,
  loadNewOrderFormData,
  syncOfflineOrdersWithTurso,
} from "@/mobile/orders-repository";

function createInMemoryLibsqlDriver(): {
  driver: LocalSqlDriver;
  syncCount: () => number;
  rawClient: Client;
} {
  const client = createClient({ url: ":memory:" });
  let syncCalls = 0;

  const driver: LocalSqlDriver = {
    async connect() {
      return { connectionId: "mem-1" };
    },
    async execute({ statement, values }) {
      await client.execute({ sql: statement, args: (values ?? []) as Value[] });
    },
    async executeBatch({ statement, values }) {
      await client.batch(
        statement.map((sql, index) => ({
          sql,
          args: ((values?.[index] ?? []) as Value[]),
        })),
        "write",
      );
    },
    async query({ statement, values }) {
      const result = await client.execute({ sql: statement, args: (values ?? []) as Value[] });
      return {
        rows: result.rows.map((row) =>
          Array.from({ length: result.columns.length }, (_, idx) => {
            const v = row[idx];
            if (v === undefined || v === null) return null;
            if (typeof v === "bigint") return Number(v);
            return v as Value;
          }),
        ),
      };
    },
    async sync() {
      syncCalls += 1;
    },
  };

  return { driver, syncCount: () => syncCalls, rawClient: client };
}

const SCHEMA_SQL = [
  `CREATE TABLE Customer (id TEXT PRIMARY KEY, name TEXT NOT NULL, locationId TEXT NOT NULL)`,
  `CREATE TABLE Product (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL,
     categoryId TEXT NOT NULL, unit TEXT NOT NULL,
     purchaseUnit TEXT, unitsPerPurchaseUnit REAL
   )`,
  `CREATE TABLE BasePrice (
     id TEXT PRIMARY KEY, productId TEXT NOT NULL, locationId TEXT NOT NULL,
     price REAL NOT NULL, active INTEGER NOT NULL
   )`,
  `CREATE TABLE SellerProfile (
     id TEXT PRIMARY KEY, sellerId TEXT NOT NULL UNIQUE,
     defaultMarginPercent REAL NOT NULL, minMarginPercent REAL NOT NULL,
     maxMarginPercent REAL NOT NULL, allowOrderMarginChange INTEGER NOT NULL,
     active INTEGER NOT NULL
   )`,
  `CREATE TABLE QuantityDiscount (
     id TEXT PRIMARY KEY, sellerId TEXT NOT NULL, categoryId TEXT, productId TEXT,
     baseUnit TEXT, unit TEXT, minQuantity INTEGER NOT NULL, maxQuantity INTEGER,
     discountPercent REAL NOT NULL, active INTEGER NOT NULL
   )`,
  `CREATE TABLE StockMovement (
     id TEXT PRIMARY KEY, productId TEXT NOT NULL, userId TEXT NOT NULL,
     orderId TEXT, type TEXT NOT NULL, quantity INTEGER NOT NULL,
     reason TEXT, createdAt TEXT NOT NULL
   )`,
  `CREATE TABLE "Order" (
     id TEXT PRIMARY KEY, customerId TEXT NOT NULL, sellerId TEXT NOT NULL,
     status TEXT NOT NULL, defaultMarginPercent REAL NOT NULL,
     appliedMarginPercent REAL NOT NULL, subtotal REAL NOT NULL,
     discount REAL NOT NULL, total REAL NOT NULL, notes TEXT,
     deliveryDate TEXT, offlineSyncId TEXT UNIQUE,
     paymentTermsApprovedAt TEXT, paymentDueAt TEXT,
     createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
   )`,
  `CREATE TABLE OrderItem (
     id TEXT PRIMARY KEY, orderId TEXT NOT NULL, productId TEXT NOT NULL,
     quantity INTEGER NOT NULL, enteredQuantity REAL, enteredUnit TEXT,
     checkedForDelivery INTEGER NOT NULL, basePrice REAL NOT NULL,
     marginPercent REAL NOT NULL, quantityDiscountPercent REAL NOT NULL,
     unitPrice REAL NOT NULL, total REAL NOT NULL, createdAt TEXT NOT NULL
   )`,
  `CREATE TABLE Payment (
     id TEXT PRIMARY KEY, orderId TEXT NOT NULL, amount REAL NOT NULL, status TEXT NOT NULL
   )`,
  `CREATE TABLE Delivery (
     id TEXT PRIMARY KEY, orderId TEXT NOT NULL, status TEXT NOT NULL,
     createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
   )`,
  `CREATE TABLE AuditLog (
     id TEXT PRIMARY KEY, userId TEXT NOT NULL, action TEXT NOT NULL,
     entity TEXT NOT NULL, entityId TEXT NOT NULL, metadata TEXT, createdAt TEXT NOT NULL
   )`,
];

describe("local.db (SQLite) + fila offline + pedidos", () => {
  let db: LocalDatabaseHandle;
  let syncCount: () => number;

  beforeEach(async () => {
    const mem = createInMemoryLibsqlDriver();
    syncCount = mem.syncCount;
    db = new LocalDatabaseHandle(mem.driver, "local.db", "catalog.db");

    await db.executeBatchTenant([
      `INSERT INTO Customer (id, name, locationId) VALUES ('cust-1', 'Mercado Central', 'loc-1')`,
      `INSERT INTO Product (id, name, active, categoryId, unit, purchaseUnit, unitsPerPurchaseUnit) VALUES ('prod-1', 'Café 500g', 1, 'cat-1', 'UN', 'CAIXA', 10)`,
      `INSERT INTO BasePrice (id, productId, locationId, price, active) VALUES ('bp-1', 'prod-1', 'loc-1', 20, 1)`,
      `INSERT INTO SellerProfile (id, sellerId, defaultMarginPercent, minMarginPercent, maxMarginPercent, allowOrderMarginChange, active) VALUES ('sp-1', 'seller-1', 25, 10, 40, 1, 1)`,
      `INSERT INTO QuantityDiscount (id, sellerId, categoryId, productId, baseUnit, unit, minQuantity, maxQuantity, discountPercent, active) VALUES ('qd-1', 'seller-1', NULL, 'prod-1', 'UN', 'CAIXA', 2, NULL, 10, 1)`,
      `INSERT INTO StockMovement (id, productId, userId, orderId, type, quantity, reason, createdAt) VALUES ('stk-in', 'prod-1', 'seller-1', NULL, 'IN', 50, 'Inicial', '2026-01-01T00:00:00Z')`,
    ]);

    // Simula dispositivo online + credenciais Turso válidas em localStorage
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: true },
      configurable: true,
    });
    const futureExp = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const creds = {
      tenant: {
        dbName: "vendas-seller-seller-1",
        url: "libsql://vendas-seller-seller-1.turso.io",
        authToken: "turso-jwt",
        authorization: "full-access",
        expiresAt: futureExp,
      },
      catalog: null,
    };
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (k: string) =>
            k === "sistema-vendas:mobile:turso-credentials" ? JSON.stringify(creds) : null,
          setItem: jest.fn(),
          removeItem: jest.fn(),
        },
      },
      configurable: true,
    });
  });

  it("carrega dados iniciais de novo pedido direto do local.db", async () => {
    const data = await loadNewOrderFormData(db, "seller-1");
    expect(data.customers).toHaveLength(1);
    expect(data.products).toHaveLength(1);
    expect(data.sellerProfile?.defaultMarginPercent).toBe(25);
  });

  it("calcula preço e desconto por caixa usando local.db + pricing-core", async () => {
    const items = await calculateOrderItemsFromLocalDb(db, "seller-1", "cust-1", [
      { productId: "prod-1", quantity: 2, enteredUnit: "CAIXA" },
    ]);

    expect(items).toHaveLength(1);
    // 20 * 10 = 200 base/caixa * 1.25 (margem 25%) * 0.90 (desc 10%) = 225/caixa
    expect(items[0].stockQuantity).toBe(20);
    expect(items[0].discountPercent).toBe(10);
    expect(items[0].unitPrice).toBeCloseTo(225);
    expect(items[0].total).toBeCloseTo(450);
  });

  it("enfileira pedido offline na tabela local_offline_draft_orders e sincroniza com Turso", async () => {
    const draft = await enqueueOfflineOrder(db, {
      sellerId: "seller-1",
      customerId: "cust-1",
      notes: "Entregar à tarde",
      total: 450,
      items: [
        {
          productId: "prod-1",
          productName: "Café 500g",
          quantity: 2,
          enteredUnit: "CAIXA",
        },
      ],
    });

    expect(draft.syncStatus).toBe("PENDING_SYNC");
    expect(await countPendingOfflineOrders(db, "seller-1")).toBe(1);

    const progress = await syncOfflineOrdersWithTurso(db, "seller-1");
    expect(progress).toEqual({ total: 1, synced: 1, failed: 0, inProgress: false });
    expect(await countPendingOfflineOrders(db, "seller-1")).toBe(0);
    expect(syncCount()).toBeGreaterThanOrEqual(2);

    const drafts = await listOfflineOrders(db, "seller-1");
    expect(drafts[0].syncStatus).toBe("SYNCED");
    expect(drafts[0].serverOrderId).toBeTruthy();

    // Garante baixa de estoque + criação de entrega + auditoria no local.db
    const orders = await db.queryTenant(`SELECT id, total FROM "Order"`);
    expect(orders.rows).toHaveLength(1);
    expect(Number(orders.rows[0][1])).toBeCloseTo(450);

    const stock = await db.queryTenant(
      `SELECT SUM(CASE WHEN type = 'OUT' THEN -quantity ELSE quantity END) FROM StockMovement`,
    );
    expect(Number(stock.rows[0][0])).toBe(30); // 50 - 20

    const deliveries = await db.queryTenant(`SELECT status FROM Delivery`);
    expect(deliveries.rows[0][0]).toBe("ASSIGNED");
  });

  it("respeita idempotência de offlineSyncId ao criar pedido no local.db", async () => {
    const first = await createOrderInLocalDb(db, "seller-1", {
      customerId: "cust-1",
      offlineSyncId: "sync-abc-1",
      items: [{ productId: "prod-1", quantity: 1, enteredUnit: "UN" }],
    });
    const second = await createOrderInLocalDb(db, "seller-1", {
      customerId: "cust-1",
      offlineSyncId: "sync-abc-1",
      items: [{ productId: "prod-1", quantity: 1, enteredUnit: "UN" }],
    });

    expect(first.success).toBe(true);
    expect(second.orderId).toBe(first.orderId);
    const orders = await db.queryTenant(`SELECT COUNT(*) FROM "Order"`);
    expect(Number(orders.rows[0][0])).toBe(1);
  });

  it("inicializa schema automático, seed local sem autenticação e lista pedidos gravados", async () => {
    const freshMem = createInMemoryLibsqlDriver();
    const freshDb = new LocalDatabaseHandle(freshMem.driver, "local.db", "catalog.db");

    await freshDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    const data = await loadNewOrderFormData(freshDb, DEFAULT_LOCAL_SELLER_ID);
    expect(data.sellerProfile?.active).toBe(true);
    expect(data.customers.length).toBeGreaterThanOrEqual(2);
    expect(data.products.length).toBeGreaterThanOrEqual(2);

    const created = await createOrderInLocalDb(freshDb, DEFAULT_LOCAL_SELLER_ID, {
      customerId: data.customers[0].id,
      items: [{ productId: data.products[0].id, quantity: 1, enteredUnit: "UN" }],
    });
    expect(created.success).toBe(true);

    const listed = await listLocalOrders(freshDb, DEFAULT_LOCAL_SELLER_ID);
    expect(listed).toHaveLength(1);
    expect(listed[0].id).toBe(created.orderId);
    expect(listed[0].customerName).toBe(data.customers[0].name);
  });
});
