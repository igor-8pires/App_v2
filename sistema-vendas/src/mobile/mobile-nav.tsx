"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadLocalServerUrl, localDb, saveLocalServerUrl } from "@/mobile/local-db";

const NAV_ITEMS = [
  { href: "/mobile", label: "Início" },
  { href: "/mobile/pedidos/novo", label: "Novo Pedido" },
  { href: "/mobile/pedidos", label: "Pedidos" },
  { href: "/mobile/clientes", label: "Clientes" },
  { href: "/mobile/produtos", label: "Produtos" },
  { href: "/mobile/precos", label: "Preços" },
  { href: "/mobile/estoque", label: "Estoque" },
  { href: "/mobile/localidades", label: "Localidades" },
  { href: "/mobile/entregas", label: "Entregas" },
];

export function MobileNav({
  active,
  onSynced,
}: {
  active: string;
  onSynced?: () => void;
}) {
  const [serverUrl, setServerUrl] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  useEffect(() => {
    setServerUrl(loadLocalServerUrl() ?? "");
  }, []);

  async function handleSync() {
    saveLocalServerUrl(serverUrl);
    localDb.reset();
    setSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await localDb.syncWithTurso();
      setSyncFeedback(
        res.synced
          ? "Sincronizado com o sqld do PC."
          : "Modo offline local (configure http://IP_DO_PC:8080).",
      );
      onSynced?.();
    } catch (err) {
      setSyncFeedback(err instanceof Error ? err.message : "Erro ao sincronizar com o PC.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <header className="-mx-4 -mt-4 mb-6 border-b border-black/5 bg-white/95 px-4 pt-3 pb-3 shadow-[0_4px_20px_rgba(23,35,61,0.05)] backdrop-blur sm:-mx-8 sm:-mt-8 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="text-base font-semibold tracking-tight text-foreground">
              Sistema de Vendas
            </span>
            <span className="rounded-full bg-[#66851c]/12 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#66851c]">
              local.db
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowConfig((v) => !v)}
              className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-black/5"
            >
              {serverUrl ? "PC Conectado" : "Servidor PC"}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSync()}
              className="rounded-xl bg-[#66851c] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {syncing ? "Sincronizando..." : "Sincronizar"}
            </button>
          </div>
        </div>

        {showConfig && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-black/10 bg-black/[0.02] p-3 text-xs">
            <input
              type="url"
              placeholder="http://192.168.0.10:8080 (sqld no WSL)"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              className="min-w-[220px] flex-1 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => void handleSync()}
              className="rounded-lg bg-zinc-900 px-3 py-1.5 font-medium text-white"
            >
              Salvar e sincronizar
            </button>
          </div>
        )}

        {syncFeedback && (
          <p className="mb-2 text-xs text-muted-foreground">{syncFeedback}</p>
        )}

        <nav aria-label="Navegação mobile" className="flex gap-1.5 overflow-x-auto pb-0.5 text-xs">
          {NAV_ITEMS.map((item) => {
            const isCurrent = active === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-xl px-3 py-1.5 font-medium transition ${
                  isCurrent
                    ? "bg-zinc-900 text-white shadow-sm"
                    : "text-muted-foreground hover:bg-black/5 hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
