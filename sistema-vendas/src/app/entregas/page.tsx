import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDeliveryDateTime } from "@/lib/delivery-date";

const statusLabels: Record<string, string> = {
  ASSIGNED: "Atribuída",
  OUT_FOR_DELIVERY: "Em entrega",
  DELIVERED: "Entregue",
  FAILED: "Falhou",
  CANCELLED: "Cancelada",
};

const statusColors: Record<string, string> = {
  ASSIGNED: "bg-gray-100 text-gray-700",
  OUT_FOR_DELIVERY: "bg-purple-100 text-purple-700",
  DELIVERED: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export default async function EntregasPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role === "VENDEDOR") redirect("/pedidos");
  if (session.user.role === "ENTREGADOR") redirect("/entregas/minhas");

  const deliveries = await prisma.delivery.findMany({
    include: {
      order: { include: { customer: true } },
      courier: true,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const romaneioDeliveries = deliveries.filter(
    (delivery) =>
      delivery.status === "ASSIGNED" ||
      delivery.status === "OUT_FOR_DELIVERY" ||
      delivery.status === "FAILED",
  );

  const totalEmEntrega = deliveries.filter((delivery) => delivery.status === "OUT_FOR_DELIVERY").length;
  const totalAtribuidas = deliveries.filter((delivery) => delivery.status === "ASSIGNED").length;
  const totalEntregues = deliveries.filter((delivery) => delivery.status === "DELIVERED").length;

  return (
    <main className="p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Todas as entregas</h1>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="#romaneio"
            className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Romaneio
          </Link>
          <Link
            href="/entregas/romaneio"
            className="inline-flex min-h-10 items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Imprimir romaneio
          </Link>
          <Link
            href="/entregas/relatorio"
            className="inline-flex min-h-10 items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Relatório de rota
          </Link>
        </div>
      </header>

      <section id="romaneio" className="mt-6 rounded-xl border bg-slate-50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Romaneio</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900">Resumo da rota</h2>
          </div>
          <Link
            href="/entregas/relatorio"
            className="inline-flex min-h-10 items-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
          >
            Ver relatório
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Atribuídas</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{totalAtribuidas}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Em entrega</p>
            <p className="mt-2 text-2xl font-semibold text-purple-700">{totalEmEntrega}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Entregues</p>
            <p className="mt-2 text-2xl font-semibold text-green-700">{totalEntregues}</p>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">Próximas ações</h3>
          {romaneioDeliveries.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Nenhuma entrega em romaneio no momento.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {romaneioDeliveries.slice(0, 5).map((delivery) => {
                const formattedDeliveryDate = formatDeliveryDateTime(delivery.order.deliveryDate);
                return (
                  <li key={delivery.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
                    <span>
                      {delivery.order.customer.name}
                      {formattedDeliveryDate && (
                        <span className="ml-2 text-xs text-slate-500">
                          · Previsão: {formattedDeliveryDate}
                        </span>
                      )}
                    </span>
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusColors[delivery.status]}`}>
                      {statusLabels[delivery.status]}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <div className="mt-6 overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Entregador</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Previsão de entrega</th>
              <th className="px-4 py-3 font-medium">Atribuída em</th>
              <th className="px-4 py-3 font-medium">Entregue em</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                  Nenhuma entrega encontrada.
                </td>
              </tr>
            )}
            {deliveries.map((delivery) => (
              <tr key={delivery.id} className="border-b last:border-0 hover:bg-gray-50">
                <td className="px-4 py-3">{delivery.order.customer.name}</td>
                <td className="px-4 py-3">{delivery.courier?.name ?? "— sem entregador —"}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-medium ${statusColors[delivery.status]}`}
                  >
                    {statusLabels[delivery.status]}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {formatDeliveryDateTime(delivery.order.deliveryDate) ?? "—"}
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {delivery.assignedAt ? delivery.assignedAt.toLocaleDateString("pt-BR") : "—"}
                </td>
                <td className="px-4 py-3 text-gray-500">
                  {delivery.deliveredAt ? delivery.deliveredAt.toLocaleDateString("pt-BR") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
