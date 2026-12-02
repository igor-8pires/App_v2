"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { listLocalCustomers, listLocalProducts, listLocalStock } from "@/mobile/catalog-repository";
import { listLocalDeliveries } from "@/mobile/deliveries-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";
import { listLocalOrders } from "@/mobile/orders-repository";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MobileDashboardPage() {
  const [stats, setStats] = useState({
    ordersCount: 0,
    ordersTotal: 0,
    customersCount: 0,
    productsCount: 0,
    lowStockCount: 0,
    pendingDeliveries: 0,
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
      const [orders, customers, products, stock, deliveries] = await Promise.all([
        listLocalOrders(localDb, DEFAULT_LOCAL_SELLER_ID),
        listLocalCustomers(localDb),
        listLocalProducts(localDb),
        listLocalStock(localDb),
        listLocalDeliveries(localDb),
      ]);
      setStats({
        ordersCount: orders.length,
        ordersTotal: orders.reduce((sum, o) => sum + o.total, 0),
        customersCount: customers.length,
        productsCount: products.length,
        lowStockCount: stock.filter((s) => s.stock <= 10).length,
        pendingDeliveries: deliveries.filter(
          (d) => d.status === "ASSIGNED" || d.status === "OUT_FOR_DELIVERY",
        ).length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao abrir local.db.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const cards = [
    { href: "/mobile/pedidos/novo", title: "Novo pedido", description: "Iniciar uma nova venda em local.db" },
    {
      href: "/mobile/pedidos",
      title: `Pedidos (${stats.ordersCount})`,
      description: `Total acumulado: ${formatBRL(stats.ordersTotal)}`,
    },
    {
      href: "/mobile/clientes",
      title: `Clientes (${stats.customersCount})`,
      description: "Cadastrar e consultar clientes",
    },
    {
      href: "/mobile/produtos",
      title: `Produtos (${stats.productsCount})`,
      description: "Catálogo disponível no dispositivo",
    },
    {
      href: "/mobile/precos",
      title: "Preços & Margens",
      description: "Preços base por localidade e margem",
    },
    {
      href: "/mobile/estoque",
      title: "Estoque",
      description: `${stats.lowStockCount} item(ns) com saldo baixo`,
    },
    {
      href: "/mobile/localidades",
      title: "Localidades",
      description: "Regiões atendidas e rotas",
    },
    {
      href: "/mobile/entregas",
      title: `Entregas (${stats.pendingDeliveries} pendentes)`,
      description: "Acompanhar e confirmar entregas",
    },
  ];

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-8 sm:py-8">
      <MobileNav active="/mobile" onSynced={() => void load()} />

      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#66851c]">
        Área comercial
      </p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Vamos vender.</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Operando direto no SQLite local (<code>local.db</code>), com sincronização opcional para o{" "}
        <code>sqld</code> do PC na rede.
      </p>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group rounded-2xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_rgba(23,35,61,0.06)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(23,35,61,0.12)]"
          >
            <h2 className="font-semibold tracking-tight">{card.title}</h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">{card.description}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
