// src/mobile/local-db.ts
//
// Gerenciador do SQLite local (local.db) no Capacitor usando
// @capawesome/capacitor-libsql como embedded replica do Turso.
//
// - Quando há token Turso válido: conecta com { path: "local.db", url, authToken }
//   para permitir leitura local + sync() bidirecional.
// - Sem rede / sem token: abre apenas { path: "local.db" } para leitura/escrita
//   local na fila offline.

import { Capacitor } from "@capacitor/core";
import { Network } from "@capacitor/network";
import type { MobileTursoCredentials } from "@/lib/turso-platform";
import { capacitorLibsqlDriver, type LocalSqlDriver, type Value } from "./libsql-driver";
import { ensureFreshTursoCredentials, loadStoredTursoCredentials } from "./token-client";

export const LOCAL_DB_PATH = "local.db";
export const CATALOG_DB_PATH = "catalog.db";
export const DEFAULT_LOCAL_SELLER_ID = "local-seller";

const LOCAL_SERVER_URL_KEY = "sistema-vendas:mobile:local-sqld-url";

export function loadLocalServerUrl(): string | null {
  if (typeof window !== "undefined") {
    const saved = window.localStorage.getItem(LOCAL_SERVER_URL_KEY)?.trim();
    if (saved) return saved.replace(/\/$/, "");
  }
  const envUrl = process.env.NEXT_PUBLIC_LOCAL_SQLD_URL?.trim();
  return envUrl ? envUrl.replace(/\/$/, "") : null;
}

export function saveLocalServerUrl(url: string | null) {
  if (typeof window === "undefined") return;
  const trimmed = url?.trim().replace(/\/$/, "");
  if (!trimmed) {
    window.localStorage.removeItem(LOCAL_SERVER_URL_KEY);
  } else {
    window.localStorage.setItem(LOCAL_SERVER_URL_KEY, trimmed);
  }
}

const LOCAL_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS Category (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS Location (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    state TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS Customer (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    locationId TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS Product (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sku INTEGER,
    costPrice REAL NOT NULL DEFAULT 0,
    active INTEGER NOT NULL,
    categoryId TEXT NOT NULL,
    unit TEXT NOT NULL,
    purchaseUnit TEXT,
    unitsPerPurchaseUnit REAL
  )`,
  `CREATE TABLE IF NOT EXISTS BasePrice (
    id TEXT PRIMARY KEY,
    productId TEXT NOT NULL,
    locationId TEXT NOT NULL,
    price REAL NOT NULL,
    active INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS SellerProfile (
    id TEXT PRIMARY KEY,
    sellerId TEXT NOT NULL UNIQUE,
    defaultMarginPercent REAL NOT NULL,
    minMarginPercent REAL NOT NULL,
    maxMarginPercent REAL NOT NULL,
    allowOrderMarginChange INTEGER NOT NULL,
    active INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS QuantityDiscount (
    id TEXT PRIMARY KEY,
    sellerId TEXT NOT NULL,
    categoryId TEXT,
    productId TEXT,
    baseUnit TEXT,
    unit TEXT,
    minQuantity INTEGER NOT NULL,
    maxQuantity INTEGER,
    discountPercent REAL NOT NULL,
    active INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS StockMovement (
    id TEXT PRIMARY KEY,
    productId TEXT NOT NULL,
    userId TEXT NOT NULL,
    orderId TEXT,
    type TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    reason TEXT,
    createdAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "Order" (
    id TEXT PRIMARY KEY,
    customerId TEXT NOT NULL,
    sellerId TEXT NOT NULL,
    status TEXT NOT NULL,
    defaultMarginPercent REAL NOT NULL,
    appliedMarginPercent REAL NOT NULL,
    subtotal REAL NOT NULL,
    discount REAL NOT NULL,
    total REAL NOT NULL,
    notes TEXT,
    deliveryDate TEXT,
    offlineSyncId TEXT UNIQUE,
    paymentTermsApprovedAt TEXT,
    paymentDueAt TEXT,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS OrderItem (
    id TEXT PRIMARY KEY,
    orderId TEXT NOT NULL,
    productId TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    enteredQuantity REAL,
    enteredUnit TEXT,
    checkedForDelivery INTEGER NOT NULL,
    basePrice REAL NOT NULL,
    marginPercent REAL NOT NULL,
    quantityDiscountPercent REAL NOT NULL,
    unitPrice REAL NOT NULL,
    total REAL NOT NULL,
    createdAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS Payment (
    id TEXT PRIMARY KEY,
    orderId TEXT NOT NULL,
    recordedById TEXT,
    method TEXT NOT NULL DEFAULT 'DINHEIRO',
    amount REAL NOT NULL,
    status TEXT NOT NULL,
    paidAt TEXT,
    createdAt TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS Delivery (
    id TEXT PRIMARY KEY,
    orderId TEXT NOT NULL,
    status TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS AuditLog (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entityId TEXT NOT NULL,
    metadata TEXT,
    createdAt TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS local_offline_draft_orders (
    local_id INTEGER PRIMARY KEY AUTOINCREMENT,
    sync_id TEXT NOT NULL UNIQUE,
    seller_id TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    notes TEXT,
    delivery_date TEXT,
    total REAL NOT NULL,
    items_json TEXT NOT NULL,
    sync_status TEXT NOT NULL,
    sync_error TEXT,
    server_order_id TEXT,
    sync_started_at TEXT,
    created_at TEXT NOT NULL
  )`,
];

export function isCapacitorNativeRuntime(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

export async function isDeviceOnline(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await Network.getStatus();
      return status.connected;
    } catch {
      return typeof navigator !== "undefined" ? navigator.onLine : true;
    }
  }
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

export class LocalDatabaseHandle {
  private tenantConnectionId: string | null = null;
  private tenantAuthToken: string | null = null;
  private tenantUrl: string | null = null;
  private catalogConnectionId: string | null = null;
  private catalogAuthToken: string | null = null;
  private schemaReady = false;

  constructor(
    private readonly driver: LocalSqlDriver = capacitorLibsqlDriver,
    private readonly localPath: string = LOCAL_DB_PATH,
    private readonly catalogPath: string = CATALOG_DB_PATH,
  ) {}

  async getTenantConnection(credentials?: MobileTursoCredentials | null): Promise<string> {
    const creds = credentials ?? loadStoredTursoCredentials();
    const localUrl = creds?.tenant ? null : loadLocalServerUrl();
    const desiredUrl = creds?.tenant?.url ?? localUrl ?? null;
    const desiredToken = creds?.tenant?.authToken ?? null;

    if (
      this.tenantConnectionId &&
      desiredUrl === this.tenantUrl &&
      (desiredToken === null || desiredToken === this.tenantAuthToken)
    ) {
      return this.tenantConnectionId;
    }

    const { connectionId } = await this.driver.connect(
      creds?.tenant
        ? {
            path: this.localPath,
            url: creds.tenant.url,
            authToken: creds.tenant.authToken,
          }
        : localUrl
          ? {
              path: this.localPath,
              url: localUrl,
              authToken: process.env.AUTH_TOKEN,
            }
          : { path: this.localPath },
    );

    this.tenantConnectionId = connectionId;
    this.tenantUrl = desiredUrl;
    this.tenantAuthToken = desiredToken;

    if (!this.schemaReady) {
      await this.driver.executeBatch({ connectionId, statement: LOCAL_SCHEMA_STATEMENTS });
      this.schemaReady = true;
    }

    return connectionId;
  }

  /**
   * Conexão ao catálogo: se houver banco de catálogo separado (read-only),
   * abre `catalog.db`; caso contrário reaproveita `local.db` do vendedor.
   */
  async getCatalogConnection(credentials?: MobileTursoCredentials | null): Promise<string> {
    const creds = credentials ?? loadStoredTursoCredentials();
    if (!creds?.catalog) {
      return this.getTenantConnection(creds);
    }

    if (this.catalogConnectionId && this.catalogAuthToken === creds.catalog.authToken) {
      return this.catalogConnectionId;
    }

    const { connectionId } = await this.driver.connect({
      path: this.catalogPath,
      url: creds.catalog.url,
      authToken: creds.catalog.authToken,
    });
    this.catalogConnectionId = connectionId;
    this.catalogAuthToken = creds.catalog.authToken;
    return connectionId;
  }

  async queryTenant(statement: string, values?: Value[]) {
    const connectionId = await this.getTenantConnection();
    return this.driver.query({ connectionId, statement, values });
  }

  async queryCatalog(statement: string, values?: Value[]) {
    const connectionId = await this.getCatalogConnection();
    return this.driver.query({ connectionId, statement, values });
  }

  async executeTenant(statement: string, values?: Value[]) {
    const connectionId = await this.getTenantConnection();
    return this.driver.execute({ connectionId, statement, values });
  }

  async executeBatchTenant(statement: string[], values?: Value[][]) {
    const connectionId = await this.getTenantConnection();
    return this.driver.executeBatch({ connectionId, statement, values });
  }

  /**
   * Popula local.db com dados iniciais de demonstração quando usado sem
   * sincronização/autenticação com servidor.
   */
  async ensureLocalDemoSeed(sellerId: string = DEFAULT_LOCAL_SELLER_ID): Promise<void> {
    const res = await this.queryTenant(
      `SELECT COUNT(*) FROM SellerProfile WHERE sellerId = ?`,
      [sellerId],
    );
    if (Number(res.rows[0]?.[0] ?? 0) > 0) return;

    const nowIso = new Date().toISOString();
    await this.executeBatchTenant(
      [
        `INSERT OR IGNORE INTO Category (id, name, active) VALUES (?, ?, 1)`,
        `INSERT OR IGNORE INTO Location (id, name, city, state, active) VALUES (?, ?, ?, ?, 1)`,
        `INSERT OR IGNORE INTO SellerProfile (
           id, sellerId, defaultMarginPercent, minMarginPercent,
           maxMarginPercent, allowOrderMarginChange, active
         ) VALUES (?, ?, 20, 5, 50, 1, 1)`,
        `INSERT OR IGNORE INTO Customer (id, name, phone, address, locationId) VALUES (?, ?, ?, ?, ?)`,
        `INSERT OR IGNORE INTO Customer (id, name, phone, address, locationId) VALUES (?, ?, ?, ?, ?)`,
        `INSERT OR IGNORE INTO Product (id, name, sku, costPrice, active, categoryId, unit, purchaseUnit, unitsPerPurchaseUnit)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        `INSERT OR IGNORE INTO Product (id, name, sku, costPrice, active, categoryId, unit, purchaseUnit, unitsPerPurchaseUnit)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        `INSERT OR IGNORE INTO BasePrice (id, productId, locationId, price, active)
         VALUES (?, ?, ?, ?, 1)`,
        `INSERT OR IGNORE INTO BasePrice (id, productId, locationId, price, active)
         VALUES (?, ?, ?, ?, 1)`,
        `INSERT OR IGNORE INTO StockMovement (id, productId, userId, orderId, type, quantity, reason, createdAt)
         VALUES (?, ?, ?, NULL, 'IN', 100, 'Saldo inicial local', ?)`,
        `INSERT OR IGNORE INTO StockMovement (id, productId, userId, orderId, type, quantity, reason, createdAt)
         VALUES (?, ?, ?, NULL, 'IN', 100, 'Saldo inicial local', ?)`,
      ],
      [
        ["cat-local-1", "Mercearia"],
        ["loc-local-1", "Centro", "São Paulo", "SP"],
        [`sp-${sellerId}`, sellerId],
        ["cust-local-1", "Cliente Balcão", "(11) 99999-0001", "Rua Principal, 100", "loc-local-1"],
        ["cust-local-2", "Mercado Exemplo", "(11) 99999-0002", "Av. Brasil, 250", "loc-local-1"],
        ["prod-local-1", "Café 500g", 101, 14, "cat-local-1", "UN", "CAIXA", 10],
        ["prod-local-2", "Açúcar 1kg", 102, 3.8, "cat-local-1", "UN", "FARDO", 12],
        ["bp-local-1", "prod-local-1", "loc-local-1", 20],
        ["bp-local-2", "prod-local-2", "loc-local-1", 5.5],
        ["stk-local-1", "prod-local-1", sellerId, nowIso],
        ["stk-local-2", "prod-local-2", sellerId, nowIso],
      ],
    );
  }

  /**
   * Renova o token Turso (se perto de expirar) e sincroniza `local.db`
   * (e `catalog.db`, se configurado) com o primário no Turso.
   */
  async syncWithTurso(
    refreshOptions?: Parameters<typeof ensureFreshTursoCredentials>[0],
  ): Promise<{ synced: boolean; refreshedToken: boolean }> {
    if (!(await isDeviceOnline())) {
      return { synced: false, refreshedToken: false };
    }

    const localUrl = loadLocalServerUrl();
    if (localUrl) {
      const tenantId = await this.getTenantConnection(null);
      await this.driver.sync({ connectionId: tenantId });
      return { synced: true, refreshedToken: false };
    }

    const { credentials, refreshed } = await ensureFreshTursoCredentials(refreshOptions);
    if (!credentials) {
      return { synced: false, refreshedToken: false };
    }

    const tenantId = await this.getTenantConnection(credentials);
    await this.driver.sync({ connectionId: tenantId });

    if (credentials.catalog) {
      const catalogId = await this.getCatalogConnection(credentials);
      await this.driver.sync({ connectionId: catalogId });
    }

    return { synced: true, refreshedToken: refreshed };
  }

  reset() {
    this.tenantConnectionId = null;
    this.tenantUrl = null;
    this.tenantAuthToken = null;
    this.catalogConnectionId = null;
    this.catalogAuthToken = null;
    this.schemaReady = false;
  }
}

export const localDb = new LocalDatabaseHandle();
