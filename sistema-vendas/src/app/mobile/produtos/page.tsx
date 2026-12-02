"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createLocalProduct,
  listLocalCategories,
  listLocalProducts,
  type LocalCategory,
  type LocalProduct,
} from "@/mobile/catalog-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function MobileProdutosPage() {
  const [products, setProducts] = useState<LocalProduct[]>([]);
  const [categories, setCategories] = useState<LocalCategory[]>([]);
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [costPrice, setCostPrice] = useState("0");
  const [unit, setUnit] = useState("UN");
  const [purchaseUnit, setPurchaseUnit] = useState("");
  const [unitsPerPurchaseUnit, setUnitsPerPurchaseUnit] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    const [prods, cats] = await Promise.all([
      listLocalProducts(localDb),
      listLocalCategories(localDb),
    ]);
    setProducts(prods);
    setCategories(cats);
    if (cats[0]) setCategoryId((prev) => prev || cats[0].id);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !categoryId) return;
    setSaving(true);
    try {
      await createLocalProduct(localDb, {
        name,
        categoryId,
        costPrice: Number(costPrice) || 0,
        unit,
        purchaseUnit: purchaseUnit || undefined,
        unitsPerPurchaseUnit: unitsPerPurchaseUnit ? Number(unitsPerPurchaseUnit) : undefined,
      });
      setName("");
      setCostPrice("0");
      setPurchaseUnit("");
      setUnitsPerPurchaseUnit("");
      await load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/produtos" />
      <h1 className="text-2xl font-semibold">Produtos (local.db)</h1>

      <form onSubmit={handleCreate} className="mt-4 max-w-xl space-y-3 rounded-md border bg-white p-4">
        <h2 className="text-sm font-semibold">Novo produto</h2>
        <input
          required
          placeholder="Nome do produto"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <div className="grid gap-2 sm:grid-cols-3">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Custo"
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            placeholder="Unidade (UN/KG)"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            placeholder="Unidade de compra (ex: CAIXA)"
            value={purchaseUnit}
            onChange={(e) => setPurchaseUnit(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="1"
            placeholder="Qtd por caixa"
            value={unitsPerPurchaseUnit}
            onChange={(e) => setUnitsPerPurchaseUnit(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-zinc-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Cadastrar produto"}
        </button>
      </form>

      <ul className="mt-6 max-w-xl divide-y rounded-md border bg-white">
        {products.map((p) => (
          <li key={p.id} className="flex items-center justify-between px-4 py-3 text-sm">
            <div>
              <p className="font-medium">
                {p.name} {p.sku ? `(SKU ${p.sku})` : ""}
              </p>
              <p className="text-xs text-zinc-500">
                {p.categoryName} • Base: {p.unit}
                {p.purchaseUnit && p.unitsPerPurchaseUnit
                  ? ` • ${p.purchaseUnit} (${p.unitsPerPurchaseUnit} ${p.unit})`
                  : ""}
              </p>
            </div>
            <span className="text-xs font-medium">Custo {formatBRL(p.costPrice)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
