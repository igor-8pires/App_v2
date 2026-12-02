"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { NewOrderForm } from "@/app/pedidos/novo/new-order-form";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";
import { countPendingOfflineOrders } from "@/mobile/offline-orders-queue";
import {
  listLocalOrders,
  loadNewOrderFormData,
  type LocalCustomerOption,
  type LocalOrderSummary,
  type LocalProductOption,
  type LocalSellerProfile,
} from "@/mobile/orders-repository";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MobileNovoPedidoPage() {
  const [customers, setCustomers] = useState<LocalCustomerOption[]>([]);
  const [products, setProducts] = useState<LocalProductOption[]>([]);
  const [sellerProfile, setSellerProfile] = useState<LocalSellerProfile | null>(null);
  const [orders, setOrders] = useState<LocalOrderSummary[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refreshLocalData = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
      const [data, savedOrders, pending] = await Promise.all([
        loadNewOrderFormData(localDb, DEFAULT_LOCAL_SELLER_ID),
        listLocalOrders(localDb, DEFAULT_LOCAL_SELLER_ID),
        countPendingOfflineOrders(localDb, DEFAULT_LOCAL_SELLER_ID),
      ]);
      setCustomers(data.customers);
      setProducts(data.products);
      setSellerProfile(data.sellerProfile);
      setOrders(savedOrders);
      setPendingCount(pending);
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : "Falha ao inicializar banco SQLite local (local.db).",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshLocalData();
  }, [refreshLocalData]);

  function handleOrderCreated(orderId?: string) {
    setStatusMessage(
      orderId
        ? `Pedido #${orderId.slice(-6).toUpperCase()} salvo em local.db.`
        : "Pedido enfileirado na fila offline de local.db.",
    );
    void refreshLocalData();
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/pedidos/novo" />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded border bg-zinc-50 px-4 py-2 text-sm">
        <div>
          <span className="font-medium">SQLite local (local.db)</span>{" "}
          <span className="text-zinc-500">
            • {orders.length} pedido(s) salvo(s) • Fila offline: {pendingCount}
          </span>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void refreshLocalData()}
          className="rounded border bg-white px-3 py-1 text-xs font-medium disabled:opacity-50"
        >
          {loading ? "Carregando..." : "Atualizar"}
        </button>
      </div>

      {dbError && (
        <p className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{dbError}</p>
      )}
      {statusMessage && (
        <p className="mb-4 rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {statusMessage}
        </p>
      )}

      <h1 className="text-2xl font-semibold">Novo pedido (local.db)</h1>
      {loading && !sellerProfile ? (
        <p className="mt-4 text-sm text-zinc-600">Inicializando local.db...</p>
      ) : !sellerProfile || !sellerProfile.active ? (
        <p className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-700">
          Perfil comercial não encontrado em <code>local.db</code>.
        </p>
      ) : (
        <NewOrderForm
          sellerId={DEFAULT_LOCAL_SELLER_ID}
          customers={customers.map((c) => ({ id: c.id, name: c.name }))}
          products={products}
          sellerProfile={{
            defaultMarginPercent: sellerProfile.defaultMarginPercent,
            minMarginPercent: sellerProfile.minMarginPercent,
            maxMarginPercent: sellerProfile.maxMarginPercent,
            allowOrderMarginChange: sellerProfile.allowOrderMarginChange,
          }}
          onOrderCreated={handleOrderCreated}
        />
      )}

      <section className="mt-10 max-w-3xl">
        <h2 className="text-lg font-semibold">Pedidos salvos em local.db</h2>
        {orders.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">Nenhum pedido gravado localmente ainda.</p>
        ) : (
          <ul className="mt-3 divide-y rounded-md border">
            {orders.map((order) => (
              <li key={order.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <Link
                    href={`/mobile/pedidos/detalhe?id=${encodeURIComponent(order.id)}`}
                    className="font-medium underline"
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
      </section>
    </main>
  );
}
