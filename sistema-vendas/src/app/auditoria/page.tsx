import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const statusLabels: Record<string, string> = {
  DRAFT: "Rascunho",
  CONFIRMED: "Confirmado",
  SEPARATING: "Separando",
  READY_FOR_DELIVERY: "Pronto p/ entrega",
  OUT_FOR_DELIVERY: "Em entrega",
  DELIVERED: "Entregue",
  CANCELLED: "Cancelado",
};

const statusColors: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  CONFIRMED: "bg-blue-100 text-blue-700",
  SEPARATING: "bg-amber-100 text-amber-700",
  READY_FOR_DELIVERY: "bg-amber-100 text-amber-700",
  OUT_FOR_DELIVERY: "bg-purple-100 text-purple-700",
  DELIVERED: "bg-emerald-100 text-emerald-700",
  CANCELLED: "bg-red-100 text-red-700",
};

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export default async function DashboardPage() {
  const session = await auth();

    if (!session?.user) {
    redirect("/login");
    }
  
    
    if (session.user.role !== "ADMIN") {
    redirect("/dashboard");
    }

  const orders = await prisma.order.findMany({
    where: { status: { not: "CANCELLED" } },
    include: {
      customer: { select: { name: true } },
      items: {
        select: {
          quantity: true,
          product: { select: { costPrice: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfPeriod = new Date(startOfToday);
  startOfPeriod.setDate(startOfPeriod.getDate() - 6);

  const revenue = orders.reduce((total, order) => total + order.total, 0);
  const expenses = orders.reduce(
    (total, order) =>
      total + order.items.reduce((orderTotal, item) => orderTotal + item.quantity * item.product.costPrice, 0),
    0,
  );
  const todayOrders = orders.filter((order) => order.createdAt >= startOfToday);
  const periodOrders = orders.filter((order) => order.createdAt >= startOfPeriod);
  const periodRevenue = periodOrders.reduce((total, order) => total + order.total, 0);
  const averageTicket = orders.length > 0 ? revenue / orders.length : 0;
  const netBalance = revenue - expenses;

  const chartDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(startOfPeriod);
    date.setDate(startOfPeriod.getDate() + index);
    const nextDate = new Date(date);
    nextDate.setDate(date.getDate() + 1);
    const value = orders
      .filter((order) => order.createdAt >= date && order.createdAt < nextDate)
      .reduce((total, order) => total + order.total, 0);

    return {
      label: date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""),
      value,
    };
  });
  const maxChartValue = Math.max(...chartDays.map((day) => day.value), 1);
  const recentOrders = orders.slice(0, 3);

    return (    
      <main className="min-h-screen bg-slate-50 p-6 text-slate-900 md:p-8">
        <div className="mx-auto max-w-7xl space-y-8">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-blue-600">Painel administrativo</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight">Auditoria de vendas</h1>
              <p className="mt-2 text-slate-500">Acompanhe pedidos, valores e o balanço financeiro.</p>
            </div>
            <Link
              href="/entregas/relatorio"
              className="inline-flex min-h-10 items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Relatório de rota
            </Link>
          </header>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo financeiro">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Pedidos hoje</p>
              <p className="mt-2 text-3xl font-bold">{todayOrders.length}</p>
              <p className="mt-2 text-sm text-slate-500">Registrados hoje</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Faturamento</p>
              <p className="mt-2 text-3xl font-bold">{currency.format(revenue)}</p>
              <p className="mt-2 text-sm text-slate-500">Pedidos não cancelados</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Ticket médio</p>
              <p className="mt-2 text-3xl font-bold">{currency.format(averageTicket)}</p>
              <p className="mt-2 text-sm text-slate-500">Por pedido</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">Saldo líquido</p>
              <p className="mt-2 text-3xl font-bold">{currency.format(netBalance)}</p>
              <p className="mt-2 text-sm text-slate-500">Receita menos custo dos produtos</p>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Evolução das vendas</h2>
                <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">Últimos 7 dias</span>
              </div>
              <div className="mt-8 flex h-52 items-end gap-3 border-b border-l border-slate-200 px-3 pb-0">
                {chartDays.map((day) => (
                  <div key={day.label} className="flex flex-1 flex-col items-center gap-2">
                    <div className="w-full rounded-t-md bg-blue-500" style={{ height: `${Math.max((day.value / maxChartValue) * 100, day.value > 0 ? 4 : 0)}%` }} />
                    <span className="text-xs text-slate-400">{day.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold">Balanço do período</h2>
              <div className="mt-6 space-y-5">
                <div className="flex items-center justify-between"><span className="text-slate-500">Receitas</span><strong className="text-emerald-600">{currency.format(periodRevenue)}</strong></div>
                <div className="flex items-center justify-between"><span className="text-slate-500">Despesas</span><strong className="text-red-500">- {currency.format(expenses)}</strong></div>
                <div className="border-t border-slate-100 pt-5"><div className="flex items-center justify-between"><span className="font-medium">Resultado</span><strong className="text-xl">{currency.format(netBalance)}</strong></div></div>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between p-6"><h2 className="text-lg font-semibold">Pedidos recentes</h2></div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-6 py-3">Pedido</th><th className="px-6 py-3">Cliente</th><th className="px-6 py-3">Data</th><th className="px-6 py-3">Valor</th><th className="px-6 py-3">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-400">Nenhum pedido registrado.</td></tr>
                  ) : recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-6 py-4 font-medium">{order.id.slice(0, 8)}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-slate-600">{order.customer.name}</td>
                      <td className="whitespace-nowrap px-6 py-4 text-slate-500">{order.createdAt.toLocaleString("pt-BR")}</td>
                      <td className="whitespace-nowrap px-6 py-4 font-medium">{currency.format(order.total)}</td>
                      <td className="px-6 py-4"><span className={`rounded-full px-3 py-1 text-xs font-medium ${statusColors[order.status]}`}>{statusLabels[order.status]}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
        </main>
    );


}