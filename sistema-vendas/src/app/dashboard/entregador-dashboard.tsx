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
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#66851c]">Logística</p>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Na rua, sem perder o ritmo.</h1>
      <p className="mt-2 text-sm text-muted-foreground">Organize sua rota e mantenha cada entrega em movimento.</p>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="group rounded-2xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_rgba(23,35,61,0.06)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(23,35,61,0.12)]"
          >
            <h2 className="font-semibold tracking-tight">{card.title}</h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
