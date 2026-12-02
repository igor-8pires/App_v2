"use client";

import { useCallback, useEffect, useState } from "react";
import {
  addLocalStockMovement,
  listLocalStock,
  type LocalStockRow,
} from "@/mobile/catalog-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";

export default function MobileEstoquePage() {
  const [rows, setRows] = useState<LocalStockRow[]>([]);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [reason, setReason] = useState("Entrada manual");

  const load = useCallback(async () => {
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    const stock = await listLocalStock(localDb);
    setRows(stock);
    if (stock[0]) setProductId((prev) => prev || stock[0].productId);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleEntry(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(quantity);
    if (!productId || !Number.isInteger(qty) || qty === 0) return;
    await addLocalStockMovement(localDb, {
      productId,
      userId: DEFAULT_LOCAL_SELLER_ID,
      type: qty > 0 ? "IN" : "ADJUSTMENT",
      quantity: qty,
      reason,
    });
    await load();
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/estoque" />
      <h1 className="text-2xl font-semibold">Estoque (local.db)</h1>

      <form onSubmit={handleEntry} className="mt-4 max-w-xl space-y-3 rounded-md border bg-white p-4">
        <h2 className="text-sm font-semibold">Lançar entrada / ajuste</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          >
            {rows.map((r) => (
              <option key={r.productId} value={r.productId}>
                {r.productName}
              </option>
            ))}
          </select>
          <input
            type="number"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            placeholder="Motivo"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
        >
          Registrar movimentação
        </button>
      </form>

      <ul className="mt-6 max-w-xl divide-y rounded-md border bg-white">
        {rows.map((r) => (
          <li key={r.productId} className="flex items-center justify-between px-4 py-3 text-sm">
            <span className="font-medium">{r.productName}</span>
            <span className="font-semibold">
              {r.stock} {r.unit}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
