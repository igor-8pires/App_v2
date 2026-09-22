// src/components/dashboard/admin-dashboard.tsx
import Link from "next/link";

const cards = [
  { title: "Vendas", href: "/pedidos", description: "Acompanhar pedidos em andamento" },
  { title: "Estoque", href: "/estoque", description: "Movimentações e níveis de estoque" },
  { title: "Produtos", href: "/produtos", description: "Cadastro de produtos e categorias" },
  { title: "Preços", href: "/precos", description: "Preços base por localidade" },
  { title: "Vendedores", href: "/usuarios", description: "Margens e perfis comerciais" },
  { title: "Entregas", href: "/entregas", description: "Status das entregas em curso" },
  { title: "Auditoria", href: "/auditoria", description: "Histórico de operações" },
  { title: "Localidades", href: "/localidades", description: "Gerenciar cidades e regiões de entrega"},
  { title: "Clientes", href: "/clientes", description: "Gerenciar clientes e contatos" },
];

export function AdminDashboard() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Dashboard — Admin</h1>
      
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
