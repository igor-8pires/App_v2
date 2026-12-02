"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  listLocalDeliveries,
  updateLocalDeliveryStatus,
  type LocalDeliveryItem,
} from "@/mobile/deliveries-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MobileEntregasPage() {
  const [deliveries, setDeliveries] = useState<LocalDeliveryItem[]>([]);

  const load = useCallback(async () => {
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    setDeliveries(await listLocalDeliveries(localDb));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleStatus(
    delivery: LocalDeliveryItem,
    status: "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED",
  ) {
    await updateLocalDeliveryStatus(localDb, delivery.id, delivery.orderId, status);
    await load();
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/entregas" />
      <h1 className="text-2xl font-semibold">Entregas (local.db)</h1>

      {deliveries.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">Nenhuma entrega gerada ainda.</p>
      ) : (
        <ul className="mt-4 max-w-2xl divide-y rounded-md border bg-white">
          {deliveries.map((d) => (
            <li key={d.id} className="space-y-2 px-4 py-3 text-sm">
              <div className="flex items-center justify-between">
                <Link
                  href={`/mobile/pedidos/detalhe?id=${encodeURIComponent(d.orderId)}`}
                  className="font-medium underline"
                >
                  Pedido #{d.orderId.slice(-6).toUpperCase()} — {d.customerName}
                </Link>
                <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium">
                  {d.status}
                </span>
              </div>
              <p className="text-xs text-zinc-500">
                {formatBRL(d.total)} {d.address ? `• ${d.address}` : ""}{" "}
                {d.phone ? `• ${d.phone}` : ""}
              </p>
              {d.status !== "DELIVERED" && (
                <div className="flex gap-2">
                  {d.status === "ASSIGNED" && (
                    <button
                      type="button"
                      onClick={() => void handleStatus(d, "OUT_FOR_DELIVERY")}
                      className="rounded border px-2.5 py-1 text-xs font-medium"
                    >
                      Saiu p/ entrega
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleStatus(d, "DELIVERED")}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                  >
                    Marcar entregue
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleStatus(d, "FAILED")}
                    className="rounded border border-red-300 px-2.5 py-1 text-xs text-red-600"
                  >
                    Falhou
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
