"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";
import {
  getLocalOrderDetail,
  recordLocalPayment,
  type LocalOrderDetail,
} from "@/mobile/orders-repository";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function OrderDetailContent() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get("id") ?? "";
  const [order, setOrder] = useState<LocalOrderDetail | null>(null);
  const [method, setMethod] = useState<"DINHEIRO" | "PIX" | "CARTAO" | "OUTRO">("PIX");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!orderId) return;
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    const detail = await getLocalOrderDetail(localDb, orderId);
    setOrder(detail);
    if (detail) {
      const remaining = Math.max(0, Math.round((detail.total - detail.paidAmount) * 100) / 100);
      setAmount(remaining > 0 ? String(remaining) : "");
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!order || !Number.isFinite(numeric) || numeric <= 0) return;
    setSaving(true);
    try {
      await recordLocalPayment(localDb, {
        orderId: order.id,
        sellerId: DEFAULT_LOCAL_SELLER_ID,
        method,
        amount: numeric,
      });
      await load();
    } finally {
      setSaving(false);
    }
  }

  if (!orderId || !order) {
    return (
      <div>
        <p className="text-sm text-zinc-600">Pedido não encontrado em local.db.</p>
        <Link href="/mobile/pedidos" className="mt-2 inline-block text-sm underline">
          Voltar para pedidos
        </Link>
      </div>
    );
  }

  const remaining = Math.max(0, Math.round((order.total - order.paidAmount) * 100) / 100);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">
          Pedido #{order.id.slice(-6).toUpperCase()} — {order.customerName}
        </h1>
        <span className="rounded bg-zinc-100 px-2.5 py-1 text-xs font-medium">{order.status}</span>
      </div>

      <div className="rounded-md border bg-white p-4 text-sm">
        <p>Total: <strong>{formatBRL(order.total)}</strong></p>
        <p>Pago: <strong>{formatBRL(order.paidAmount)}</strong></p>
        <p>Saldo: <strong>{formatBRL(remaining)}</strong></p>
        {order.notes && <p className="mt-2 text-zinc-600">Obs: {order.notes}</p>}
      </div>

      <div>
        <h2 className="text-sm font-semibold">Itens</h2>
        <ul className="mt-2 divide-y rounded-md border bg-white text-sm">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between px-4 py-2">
              <span>
                {item.productName} ({item.quantity} {item.unit})
              </span>
              <span>{formatBRL(item.total)}</span>
            </li>
          ))}
        </ul>
      </div>

      {remaining > 0 && (
        <form onSubmit={handlePay} className="space-y-3 rounded-md border bg-white p-4">
          <h2 className="text-sm font-semibold">Registrar pagamento</h2>
          <div className="flex gap-2">
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as typeof method)}
              className="rounded border px-3 py-2 text-sm"
            >
              <option value="PIX">PIX</option>
              <option value="DINHEIRO">Dinheiro</option>
              <option value="CARTAO">Cartão</option>
              <option value="OUTRO">Outro</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-32 rounded border px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Receber"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function MobilePedidoDetalhePage() {
  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/pedidos" />
      <Suspense fallback={<p className="text-sm text-zinc-500">Carregando pedido...</p>}>
        <OrderDetailContent />
      </Suspense>
    </main>
  );
}
