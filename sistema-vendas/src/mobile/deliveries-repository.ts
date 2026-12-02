// src/mobile/deliveries-repository.ts
//
// Listagem e atualização de entregas no SQLite local (local.db).

import type { LocalDatabaseHandle } from "./local-db";

export type LocalDeliveryItem = {
  id: string;
  orderId: string;
  status: string;
  customerName: string;
  address: string | null;
  phone: string | null;
  total: number;
  deliveryDate: string | null;
  createdAt: string;
};

export async function listLocalDeliveries(db: LocalDatabaseHandle): Promise<LocalDeliveryItem[]> {
  const { rows } = await db.queryTenant(
    `SELECT d.id, d.orderId, d.status, COALESCE(c.name, o.customerId),
            c.address, c.phone, o.total, o.deliveryDate, d.createdAt
     FROM Delivery d
     INNER JOIN "Order" o ON o.id = d.orderId
     LEFT JOIN Customer c ON c.id = o.customerId
     ORDER BY d.createdAt DESC
     LIMIT 50`,
  );
  return rows.map((r) => ({
    id: String(r[0]),
    orderId: String(r[1]),
    status: String(r[2]),
    customerName: String(r[3]),
    address: r[4] === null ? null : String(r[4]),
    phone: r[5] === null ? null : String(r[5]),
    total: Number(r[6]),
    deliveryDate: r[7] === null ? null : String(r[7]),
    createdAt: String(r[8]),
  }));
}

export async function updateLocalDeliveryStatus(
  db: LocalDatabaseHandle,
  deliveryId: string,
  orderId: string,
  status: "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED",
) {
  const nowIso = new Date().toISOString();
  const orderStatus =
    status === "OUT_FOR_DELIVERY"
      ? "OUT_FOR_DELIVERY"
      : status === "DELIVERED"
        ? "DELIVERED"
        : "CONFIRMED";

  await db.executeBatchTenant(
    [
      `UPDATE Delivery SET status = ?, updatedAt = ? WHERE id = ?`,
      `UPDATE "Order" SET status = ?, updatedAt = ? WHERE id = ?`,
    ],
    [
      [status, nowIso, deliveryId],
      [orderStatus, nowIso, orderId],
    ],
  );
}
