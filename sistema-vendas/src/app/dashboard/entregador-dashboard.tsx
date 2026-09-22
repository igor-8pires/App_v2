// src/components/dashboard/entregador-dashboard.tsx
import Link from "next/link";

const cards = [
  { title: "Entregas atribuídas", href: "/entregas", description: "Suas entregas do dia" },
  { title: "Status", href: "/entregas", description: "Atualizar status de uma entrega" },
  { title: "Ocorrências", href: "/entregas", description: "Registrar problemas na entrega" },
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
