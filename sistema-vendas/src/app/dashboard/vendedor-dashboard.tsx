// src/components/dashboard/vendedor-dashboard.tsx
import Link from "next/link";

const cards = [
  { title: "Novo pedido", href: "/pedidos/novo", description: "Iniciar uma nova venda" },
  { title: "Pedidos", href: "/pedidos", description: "Ver seus pedidos em andamento" },
  { title: "Novo cliente", href: "/clientes/novo", description: "Cadastrar um novo cliente" },
  { title: "Clientes", href: "/clientes", description: "Buscar e editar clientes" },
  { title: "Produtos", href: "/produtos", description: "Consultar produtos disponíveis" },
  { title: "Preços", href: "/precos", description: "Consultar seus preços e margem" },
];

export function VendedorDashboard() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Dashboard — Vendedor</h1>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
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
