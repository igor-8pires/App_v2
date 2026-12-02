"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createLocalCustomer,
  listLocalCustomers,
  listLocalLocations,
  type LocalCustomer,
  type LocalLocation,
} from "@/mobile/catalog-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";

export default function MobileClientesPage() {
  const [customers, setCustomers] = useState<LocalCustomer[]>([]);
  const [locations, setLocations] = useState<LocalLocation[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [locationId, setLocationId] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    const [custs, locs] = await Promise.all([
      listLocalCustomers(localDb),
      listLocalLocations(localDb),
    ]);
    setCustomers(custs);
    setLocations(locs);
    if (locs[0]) setLocationId((prev) => prev || locs[0].id);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !locationId) return;
    setSaving(true);
    try {
      await createLocalCustomer(localDb, { name, phone, address, locationId });
      setName("");
      setPhone("");
      setAddress("");
      await load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/clientes" />
      <h1 className="text-2xl font-semibold">Clientes (local.db)</h1>

      <form onSubmit={handleCreate} className="mt-4 max-w-xl space-y-3 rounded-md border bg-white p-4">
        <h2 className="text-sm font-semibold">Novo cliente</h2>
        <input
          required
          placeholder="Nome do cliente"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            placeholder="Telefone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name} ({loc.city})
              </option>
            ))}
          </select>
        </div>
        <input
          placeholder="Endereço"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="w-full rounded border px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-zinc-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
        >
          {saving ? "Salvando..." : "Cadastrar cliente"}
        </button>
      </form>

      <ul className="mt-6 max-w-xl divide-y rounded-md border bg-white">
        {customers.map((c) => (
          <li key={c.id} className="px-4 py-3 text-sm">
            <p className="font-medium">{c.name}</p>
            <p className="text-xs text-zinc-500">
              {c.locationName} {c.phone ? `• ${c.phone}` : ""} {c.address ? `• ${c.address}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
