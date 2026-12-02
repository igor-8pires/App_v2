"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createLocalLocation,
  listLocalLocations,
  type LocalLocation,
} from "@/mobile/catalog-repository";
import { DEFAULT_LOCAL_SELLER_ID, localDb } from "@/mobile/local-db";
import { MobileNav } from "@/mobile/mobile-nav";

export default function MobileLocalidadesPage() {
  const [locations, setLocations] = useState<LocalLocation[]>([]);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("SP");

  const load = useCallback(async () => {
    await localDb.ensureLocalDemoSeed(DEFAULT_LOCAL_SELLER_ID);
    setLocations(await listLocalLocations(localDb));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !city.trim() || !state.trim()) return;
    await createLocalLocation(localDb, { name, city, state });
    setName("");
    setCity("");
    await load();
  }

  return (
    <main className="p-4 sm:p-8">
      <MobileNav active="/mobile/localidades" />
      <h1 className="text-2xl font-semibold">Localidades (local.db)</h1>

      <form onSubmit={handleCreate} className="mt-4 max-w-xl space-y-3 rounded-md border bg-white p-4">
        <h2 className="text-sm font-semibold">Nova localidade</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            required
            placeholder="Bairro / Região"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Cidade"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            required
            maxLength={2}
            placeholder="UF"
            value={state}
            onChange={(e) => setState(e.target.value.toUpperCase())}
            className="rounded border px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
        >
          Cadastrar localidade
        </button>
      </form>

      <ul className="mt-6 max-w-xl divide-y rounded-md border bg-white">
        {locations.map((l) => (
          <li key={l.id} className="px-4 py-3 text-sm">
            <span className="font-medium">{l.name}</span>{" "}
            <span className="text-zinc-500">
              — {l.city}/{l.state}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}
