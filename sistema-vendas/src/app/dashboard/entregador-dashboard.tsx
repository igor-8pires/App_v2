// src/components/dashboard/entregador-dashboard.tsx
import Link from "next/link";

const cards = [
  { title: "Minhas entregas", href: "/entregas/minhas", description: "Ver pedidos assumidos e atualizar status" },
  { title: "Entregas disponíveis", href: "/entregas/disponiveis", description: "Assumir novos pedidos para entrega" },
  { title: "Relação de itens", href: "/entregas/relacao", description: "Conferir itens dos pedidos ainda não iniciados" },
  { title: "Histórico", href: "/entregas/historico", description: "Consultar entregas encerradas" },
];

export function EntregadorDashboard() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Dashboard — Entregador</h1>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="rounded-lg border bg-white p-4 shadow-sm transition hover:shadow-md"
          >
            <h2 className="font-medium">{card.title}</h2>
            <p className="mt-1 text-sm text-gray-500">{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
