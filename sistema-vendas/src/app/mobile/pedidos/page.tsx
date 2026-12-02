"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";
import { listLocalOrders, type LocalOrderSummary } from "@/mobile/orders-repository";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MobilePedidosPage() {
  const [orders, setOrders] = useState<LocalOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
      setOrders(await listLocalOrders(localDb, DEFAULT_LOCAL_SELLER_ID));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/pedidos" />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Pedidos (local.db)</h1>
        <Link
          href="/mobile/pedidos/novo"
          className="rounded-md bg-zinc-900 px-3 py-2 text-xs font-medium text-white"
        >
          + Novo Pedido
        </Link>
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-zinc-500">Carregando pedidos...</p>
      ) : orders.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">Nenhum pedido salvo em local.db.</p>
      ) : (
        <ul className="mt-4 divide-y rounded-md border bg-white">
          {orders.map((order) => (
            <li key={order.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <Link
                  href={`/mobile/pedidos/detalhe?id=${encodeURIComponent(order.id)}`}
                  className="font-medium text-zinc-900 underline"
                >
                  #{order.id.slice(-6).toUpperCase()} — {order.customerName}
                </Link>
                <p className="text-xs text-zinc-500">
                  {order.status} • {new Date(order.createdAt).toLocaleString("pt-BR")}
                </p>
              </div>
              <span className="font-semibold">{formatBRL(order.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
