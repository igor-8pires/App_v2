// src/mobile/offline-orders-queue.ts
//
// Fila offline de pedidos persistida diretamente no SQLite local (local.db)
// na tabela `local_offline_draft_orders`.

import type { LocalDatabaseHandle } from "./local-db";

export type OfflineOrderSyncStatus = "PENDING_SYNC" | "SYNCING" | "SYNCED" | "SYNC_ERROR";

export type OfflineOrderItemPayload = {
  productId: string;
  productName: string;
  quantity: number;
  enteredUnit?: string;
  finalUnitPrice?: number;
};

export type SqliteDraftOrder = {
  localId: number;
  syncId: string;
  sellerId: string;
  customerId: string;
  notes: string | null;
  deliveryDate: string | null;
  total: number;
  items: OfflineOrderItemPayload[];
  syncStatus: OfflineOrderSyncStatus;
  syncError: string | null;
  serverOrderId: string | null;
  syncStartedAt: string | null;
  createdAt: string;
};

const STALE_SYNC_MS = 5 * 60 * 1000;

const SELECT_COLUMNS = `
  local_id, sync_id, seller_id, customer_id, notes, delivery_date,
  total, items_json, sync_status, sync_error, server_order_id,
  sync_started_at, created_at
`;

function mapRow(row: Array<string | number | null>): SqliteDraftOrder {
  return {
    localId: Number(row[0]),
    syncId: String(row[1]),
    sellerId: String(row[2]),
    customerId: String(row[3]),
    notes: row[4] === null ? null : String(row[4]),
    deliveryDate: row[5] === null ? null : String(row[5]),
    total: Number(row[6]),
    items: JSON.parse(String(row[7] ?? "[]")) as OfflineOrderItemPayload[],
    syncStatus: String(row[8]) as OfflineOrderSyncStatus,
    syncError: row[9] === null ? null : String(row[9]),
    serverOrderId: row[10] === null ? null : String(row[10]),
    syncStartedAt: row[11] === null ? null : String(row[11]),
    createdAt: String(row[12]),
  };
}

export function generateSyncId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  if (cryptoApi?.getRandomValues) {
    return Array.from(cryptoApi.getRandomValues(new Uint32Array(4)), (v) => v.toString(16)).join("-");
  }
  return `sync-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function enqueueOfflineOrder(
  db: LocalDatabaseHandle,
  input: {
    syncId?: string;
    sellerId: string;
    customerId: string;
    notes?: string | null;
    deliveryDate?: string | null;
    total: number;
    items: OfflineOrderItemPayload[];
  },
): Promise<SqliteDraftOrder> {
  const syncId = input.syncId || generateSyncId();
  const createdAt = new Date().toISOString();

  await db.executeTenant(
    `INSERT INTO local_offline_draft_orders (
       sync_id, seller_id, customer_id, notes, delivery_date,
       total, items_json, sync_status, sync_error, server_order_id,
       sync_started_at, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING_SYNC', NULL, NULL, NULL, ?)`,
    [
      syncId,
      input.sellerId,
      input.customerId,
      input.notes ?? null,
      input.deliveryDate ?? null,
      input.total,
      JSON.stringify(input.items),
      createdAt,
    ],
  );

  const { rows } = await db.queryTenant(
    `SELECT ${SELECT_COLUMNS} FROM local_offline_draft_orders WHERE sync_id = ?`,
    [syncId],
  );
  if (rows.length === 0) {
    throw new Error("Falha ao recuperar rascunho salvo no SQLite.");
  }
  return mapRow(rows[0]);
}

export async function listOfflineOrders(
  db: LocalDatabaseHandle,
  sellerId: string,
): Promise<SqliteDraftOrder[]> {
  const { rows } = await db.queryTenant(
    `SELECT ${SELECT_COLUMNS}
     FROM local_offline_draft_orders
     WHERE seller_id = ?
     ORDER BY local_id DESC`,
    [sellerId],
  );
  return rows.map(mapRow);
}

export async function countPendingOfflineOrders(
  db: LocalDatabaseHandle,
  sellerId: string,
): Promise<number> {
  const { rows } = await db.queryTenant(
    `SELECT COUNT(*)
     FROM local_offline_draft_orders
     WHERE seller_id = ? AND sync_status IN ('PENDING_SYNC', 'SYNCING')`,
    [sellerId],
  );
  return Number(rows[0]?.[0] ?? 0);
}

export async function claimPendingOfflineOrders(
  db: LocalDatabaseHandle,
  sellerId: string,
  nowMs = Date.now(),
): Promise<SqliteDraftOrder[]> {
  const { rows } = await db.queryTenant(
    `SELECT ${SELECT_COLUMNS}
     FROM local_offline_draft_orders
     WHERE seller_id = ? AND sync_status IN ('PENDING_SYNC', 'SYNCING')
     ORDER BY local_id ASC`,
    [sellerId],
  );

  const staleBefore = nowMs - STALE_SYNC_MS;
  const candidates = rows.map(mapRow).filter((draft) => {
    if (draft.syncStatus === "PENDING_SYNC") return true;
    const startedAt = Date.parse(draft.syncStartedAt || draft.createdAt);
    return !Number.isFinite(startedAt) || startedAt <= staleBefore;
  });

  if (candidates.length === 0) return [];

  const syncStartedAt = new Date(nowMs).toISOString();
  await db.executeBatchTenant(
    candidates.map(
      () =>
        `UPDATE local_offline_draft_orders
         SET sync_status = 'SYNCING', sync_started_at = ?, sync_error = NULL
         WHERE local_id = ?`,
    ),
    candidates.map((draft) => [syncStartedAt, draft.localId]),
  );

  return candidates.map((draft) => ({
    ...draft,
    syncStatus: "SYNCING",
    syncStartedAt,
    syncError: null,
  }));
}

export async function markOfflineOrderSynced(
  db: LocalDatabaseHandle,
  localId: number,
  serverOrderId: string,
) {
  await db.executeTenant(
    `UPDATE local_offline_draft_orders
     SET sync_status = 'SYNCED', server_order_id = ?, sync_started_at = NULL, sync_error = NULL
     WHERE local_id = ?`,
    [serverOrderId, localId],
  );
}

export async function markOfflineOrderError(
  db: LocalDatabaseHandle,
  localId: number,
  message: string,
) {
  await db.executeTenant(
    `UPDATE local_offline_draft_orders
     SET sync_status = 'SYNC_ERROR', sync_started_at = NULL, sync_error = ?
     WHERE local_id = ?`,
    [message, localId],
  );
}

export async function requeueOfflineOrder(
  db: LocalDatabaseHandle,
  localId: number,
  message: string,
) {
  await db.executeTenant(
    `UPDATE local_offline_draft_orders
     SET sync_status = 'PENDING_SYNC', sync_started_at = NULL, sync_error = ?
     WHERE local_id = ?`,
    [message, localId],
  );
}
