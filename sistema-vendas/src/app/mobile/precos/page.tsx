"use client";

import { useCallback, useEffect, useState } from "react";
import {
  listLocalBasePrices,
  listLocalLocations,
  listLocalProducts,
  updateLocalSellerMargin,
  upsertLocalBasePrice,
  type LocalBasePriceRow,
  type LocalLocation,
  type LocalProduct,
} from "@/mobile/catalog-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";
import { loadNewOrderFormData } from "@/mobile/orders-repository";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MobilePrecosPage() {
  const [prices, setPrices] = useState<LocalBasePriceRow[]>([]);
  const [products, setProducts] = useState<LocalProduct[]>([]);
  const [locations, setLocations] = useState<LocalLocation[]>([]);
  const [productId, setProductId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [price, setPrice] = useState("");
  const [margin, setMargin] = useState("20");
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    const [bp, prods, locs, formData] = await Promise.all([
      listLocalBasePrices(localDb),
      listLocalProducts(localDb),
      listLocalLocations(localDb),
      loadNewOrderFormData(localDb, DEFAULT_LOCAL_SELLER_ID),
    ]);
    setPrices(bp);
    setProducts(prods);
    setLocations(locs);
    if (prods[0]) setProductId((prev) => prev || prods[0].id);
    if (locs[0]) setLocationId((prev) => prev || locs[0].id);
    if (formData.sellerProfile) {
      setMargin(String(formData.sellerProfile.defaultMarginPercent));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSavePrice(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(price);
    if (!productId || !locationId || !Number.isFinite(numeric) || numeric <= 0) return;
    await upsertLocalBasePrice(localDb, { productId, locationId, price: numeric });
    setPrice("");
    setMessage("Preço base atualizado em local.db.");
    await load();
  }

  async function handleSaveMargin(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(margin);
    if (!Number.isFinite(numeric)) return;
    await updateLocalSellerMargin(localDb, DEFAULT_LOCAL_SELLER_ID, numeric);
    setMessage("Margem padrão atualizada em local.db.");
    await load();
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/precos" />
      <h1 className="text-2xl font-semibold">Preços & Margens (local.db)</h1>

      {message && (
        <p className="mt-3 rounded-md bg-emerald-50 px-4 py-2 text-sm text-emerald-700">{message}</p>
      )}

      <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        <form onSubmit={handleSavePrice} className="space-y-3 rounded-md border bg-white p-4">
          <h2 className="text-sm font-semibold">Definir preço base</h2>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full rounded border px-3 py-2 text-sm"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="w-full rounded border px-3 py-2 text-sm"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="Preço base (R$)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
          >
            Salvar preço
          </button>
        </form>

        <form onSubmit={handleSaveMargin} className="space-y-3 rounded-md border bg-white p-4">
          <h2 className="text-sm font-semibold">Margem padrão do vendedor (%)</h2>
          <input
            type="number"
            step="0.1"
            required
            value={margin}
            onChange={(e) => setMargin(e.target.value)}
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
          >
            Atualizar margem
          </button>
        </form>
      </div>

      <ul className="mt-6 max-w-3xl divide-y rounded-md border bg-white">
        {prices.map((bp) => (
          <li key={bp.id} className="flex items-center justify-between px-4 py-3 text-sm">
            <span>
              {bp.productName} — <span className="text-zinc-500">{bp.locationName}</span>
            </span>
            <span className="font-semibold">{formatBRL(bp.price)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
