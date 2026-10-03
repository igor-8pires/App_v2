import Link from "next/link";
import { ArrowUpRight, Check, Package, Scale, Truck } from "lucide-react";

type DashboardDelivery = {
  id: string;
  orderId: string;
  status: "ASSIGNED" | "OUT_FOR_DELIVERY";
  customerName: string;
  address: string | null;
  items: {
    id: string;
    productName: string;
    quantity: number;
    unit: string;
    total: number;
  }[];
};

const shortcuts = [
  {
    title: "Minhas entregas",
    href: "/entregas/minhas",
    description: "Atualizar o andamento das entregas assumidas",
  },
  {
    title: "Entregas disponíveis",
    href: "/entregas/disponiveis",
    description: "Assumir pedidos que aguardam entregador",
  },
  {
    title: "Relação de itens",
    href: "/entregas/relacao",
    description: "Consultar a separação consolidada",
  },
  {
    title: "Histórico",
    href: "/entregas/historico",
    description: "Rever entregas encerradas",
  },
];

function formatQuantity(value: number) {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatOrderId(orderId: string) {
  return `#${orderId.slice(-6).toUpperCase()}`;
}

export function EntregadorDashboard({
  deliveries,
}: {
  deliveries: DashboardDelivery[];
}) {
  const items = deliveries.flatMap((delivery) => delivery.items);
  const fractionalCount = items.filter((item) => !Number.isInteger(item.quantity)).length;
  const wholeCount = items.length - fractionalCount;

  const unitTotals = items.reduce<
    Map<
      string,
      {
        whole: number;
        fractional: number;
        wholeLines: number;
        fractionalLines: number;
      }
    >
  >((totals, item) => {
    const current = totals.get(item.unit) ?? {
      whole: 0,
      fractional: 0,
      wholeLines: 0,
      fractionalLines: 0,
    };
    if (Number.isInteger(item.quantity)) {
      current.whole += item.quantity;
      current.wholeLines += 1;
    } else {
      current.fractional += item.quantity;
      current.fractionalLines += 1;
    }
    totals.set(item.unit, current);
    return totals;
  }, new Map());

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase text-emerald-800">
            Painel do entregador
          </p>
          <h1 className="text-3xl font-semibold text-slate-950">Rota e conferência</h1>
          <p className="mt-2 text-sm text-slate-600">
            Acompanhe as entregas ativas e confira as quantidades por unidade.
          </p>
        </div>
        <Link
          href="/entregas/minhas"
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-md bg-emerald-800 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-900 sm:self-auto"
        >
          Abrir minhas entregas
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </header>

      <section aria-label="Resumo da rota" className="grid gap-3 sm:grid-cols-3">
        <div className="border-l-4 border-emerald-700 bg-white px-4 py-4 shadow-sm">
          <p className="text-sm text-slate-600">Entregas ativas</p>
          <p className="mt-1 text-3xl font-semibold text-slate-950">{deliveries.length}</p>
        </div>
        <div className="border-l-4 border-amber-500 bg-white px-4 py-4 shadow-sm">
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Scale className="size-4" aria-hidden="true" /> Linhas fracionadas
          </p>
          <p className="mt-1 text-3xl font-semibold text-slate-950">{fractionalCount}</p>
        </div>
        <div className="border-l-4 border-sky-700 bg-white px-4 py-4 shadow-sm">
          <p className="flex items-center gap-2 text-sm text-slate-600">
            <Check className="size-4" aria-hidden="true" /> Linhas inteiras
          </p>
          <p className="mt-1 text-3xl font-semibold text-slate-950">{wholeCount}</p>
        </div>
      </section>

      <section className="border-y border-slate-200 py-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">Quantidades para conferência</h2>
            <p className="mt-1 text-sm text-slate-600">
              Totais agrupados por unidade; fracionados e inteiros permanecem separados.
            </p>
          </div>
          <span className="text-sm text-slate-500">{items.length} linhas de produto</span>
        </div>

        {unitTotals.size === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Nenhum item em entregas ativas.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="border-b border-slate-200 text-left text-slate-500">
                <tr>
                  <th className="py-3 pr-4 font-medium">Unidade</th>
                  <th className="px-4 py-3 text-right font-medium">Inteiros</th>
                  <th className="px-4 py-3 text-right font-medium">Fracionados</th>
                  <th className="py-3 pl-4 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {[...unitTotals.entries()]
                  .sort(([left], [right]) => left.localeCompare(right))
                  .map(([unit, total]) => (
                    <tr key={unit} className="border-b border-slate-100 last:border-0">
                      <th scope="row" className="py-3 pr-4 text-left font-semibold text-slate-900">
                        {unit}
                      </th>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatQuantity(total.whole)}
                        <span className="ml-1 text-xs text-slate-500">
                          ({total.wholeLines} linhas)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatQuantity(total.fractional)}
                        <span className="ml-1 text-xs text-slate-500">
                          ({total.fractionalLines} linhas)
                        </span>
                      </td>
                      <td className="py-3 pl-4 text-right font-semibold tabular-nums">
                        {formatQuantity(total.whole + total.fractional)} {unit}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center gap-2">
          <Truck className="size-5 text-emerald-800" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-slate-950">Entregas ativas</h2>
        </div>

        {deliveries.length === 0 ? (
          <div className="border border-dashed border-slate-300 px-5 py-8 text-center">
            <Package className="mx-auto size-6 text-slate-400" aria-hidden="true" />
            <p className="mt-3 font-medium text-slate-800">Nenhuma entrega ativa</p>
            <p className="mt-1 text-sm text-slate-500">
              Assuma uma entrega disponível para começar sua rota.
            </p>
            <Link
              href="/entregas/disponiveis"
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline"
            >
              Ver entregas disponíveis <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {deliveries.map((delivery) => (
              <article key={delivery.id} className="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="font-semibold text-slate-950">{delivery.customerName}</h3>
                    <span className="text-xs text-slate-500">Pedido {formatOrderId(delivery.orderId)}</span>
                    <span
                      className={`rounded-sm px-2 py-1 text-xs font-medium ${
                        delivery.status === "OUT_FOR_DELIVERY"
                          ? "bg-amber-100 text-amber-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {delivery.status === "OUT_FOR_DELIVERY" ? "Em rota" : "Aguardando início"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {delivery.address ?? "Endereço não informado"}
                  </p>
                  <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
                    {delivery.items.map((item) => (
                      <li key={item.id} className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-baseline gap-3 py-2 text-sm">
                        <span className="font-semibold tabular-nums text-slate-950">
                          {formatQuantity(item.quantity)}
                        </span>
                        <span className="text-slate-500">{item.unit}</span>
                        <span className="text-slate-700">{item.productName}</span>
                        <span className="text-right font-medium tabular-nums text-slate-950">
                          {formatBRL(item.total)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href={`/pedidos/${delivery.orderId}`}
                  className="inline-flex h-9 items-center gap-2 self-start text-sm font-semibold text-emerald-800 hover:underline"
                >
                  Conferir pedido <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      <nav aria-label="Navegação de entregas" className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-4">
        {shortcuts.map((shortcut) => (
          <Link
            key={shortcut.href}
            href={shortcut.href}
            className="group flex items-start justify-between gap-3 border-t border-slate-200 py-4 hover:border-emerald-700"
          >
            <span>
              <span className="block font-semibold text-slate-900">{shortcut.title}</span>
              <span className="mt-1 block text-sm text-slate-600">{shortcut.description}</span>
            </span>
            <ArrowUpRight className="mt-1 size-4 shrink-0 text-slate-400 group-hover:text-emerald-800" aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </div>
  );
}