import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { assignDeliveryAction, updateDeliveryStatusAction } from "./actions";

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

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatQuantity(value: number) {
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

type DeliveryView = "mine" | "available" | "relation" | "history";

export async function EntregadorView({
  entregadorId,
  view,
}: {
  entregadorId: string;
  view: DeliveryView;
}) {
  const deliveries = await prisma.delivery.findMany({
    where:
      view === "mine"
        ? { courierId: entregadorId, status: { in: ["ASSIGNED", "OUT_FOR_DELIVERY"] } }
        : view === "available"
          ? { courierId: null, status: "ASSIGNED" }
          : view === "relation"
            ? { courierId: entregadorId, status: "ASSIGNED" }
            : { courierId: entregadorId, status: { in: ["DELIVERED", "FAILED", "CANCELLED"] } },
    include: {
      order: {
        include: { customer: true, items: { include: { product: true } } },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const consolidatedItems = new Map<
    string,
    {
      productId: string;
      productName: string;
      unit: string;
      wholeQuantity: number;
      fractionalQuantity: number;
      wholeLines: number;
      fractionalLines: number;
      total: number;
    }
  >();

  if (view === "relation") {
    for (const delivery of deliveries) {
      if (delivery.status !== "ASSIGNED") continue;
      for (const item of delivery.order.items) {
        const quantity = item.enteredQuantity ?? item.quantity;
        const unit = item.enteredUnit ?? item.product.unit;
        const key = `${item.productId}:${unit}`;
        const current = consolidatedItems.get(key) ?? {
          productId: item.productId,
          productName: item.product.name,
          unit,
          wholeQuantity: 0,
          fractionalQuantity: 0,
          wholeLines: 0,
          fractionalLines: 0,
          total: 0,
        };
        if (Number.isInteger(quantity)) {
          current.wholeQuantity += quantity;
          current.wholeLines += 1;
        } else {
          current.fractionalQuantity += quantity;
          current.fractionalLines += 1;
        }
        current.total += item.total;
        consolidatedItems.set(key, current);
      }
    }
  }

  const relationItems = [...consolidatedItems.values()].sort((left, right) =>
    left.productName.localeCompare(right.productName) || left.unit.localeCompare(right.unit),
  );
  const relationWholeLines = relationItems.reduce((total, item) => total + item.wholeLines, 0);
  const relationFractionalLines = relationItems.reduce(
    (total, item) => total + item.fractionalLines,
    0,
  );

  return (
    <main className="space-y-8 p-8">
      <div>
        <h1 className="text-2xl font-semibold">
          {view === "mine"
            ? "Minhas entregas"
            : view === "available"
              ? "Entregas disponíveis"
              : view === "relation"
                ? "Relação de itens"
                : "Histórico de entregas"}
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          {view === "mine"
            ? "Consulte apenas os pedidos assumidos que ainda serão entregues."
            : view === "available"
              ? "Pedidos atribuídos que ainda aguardam um entregador."
              : view === "relation"
                ? "Resumo dos itens dos pedidos assumidos e ainda não iniciados."
                : "Entregas já concluídas, falhadas ou canceladas."}
        </p>
      </div>

      {deliveries.length === 0 && (
        <p className="rounded-lg border bg-white p-6 text-sm text-gray-400">
          {view === "mine"
            ? "Você não possui entregas assumidas em andamento."
            : view === "available"
              ? "Nenhuma entrega disponível no momento."
              : view === "relation"
                ? "Não há itens para consolidar."
                : "Nenhum histórico de entrega encontrado."}
        </p>
      )}

      {view !== "relation" && <div className="space-y-3">
        {deliveries.map((delivery) => (
          <div
            key={delivery.id}
            className="flex flex-col justify-between gap-5 rounded-lg border bg-white p-4 lg:flex-row"
          >
            <div>
              <p className="font-medium">{delivery.order.customer.name}</p>
              <p className="text-sm text-gray-500">
                {delivery.order.customer.address ?? "Endereço não informado"}
              </p>
              <div className="mt-3 border-t pt-3 text-sm text-gray-600">
                <p className="font-medium text-gray-800">Itens do pedido</p>
                {delivery.order.items.map((item) => {
                  const quantity = item.enteredQuantity ?? item.quantity;
                  const unit = item.enteredUnit ?? item.product.unit;
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-baseline gap-2 py-1"
                    >
                      <span className="font-semibold tabular-nums">{formatQuantity(quantity)}</span>
                      <span className="text-gray-500">{unit}</span>
                      <span>{item.product.name}</span>
                      <span className="text-right font-medium tabular-nums">{formatBRL(item.total)}</span>
                    </div>
                  );
                })}
                <p className="mt-1 font-medium text-gray-800">
                  Total: {formatBRL(delivery.order.total)}
                </p>
              </div>
              <span
                className={`mt-2 inline-block rounded-full px-2 py-1 text-xs font-medium ${statusColors[delivery.status]}`}
              >
                {statusLabels[delivery.status]}
              </span>
            </div>

            <div className="flex items-start gap-2">
              {view === "available" ? (
                <form
                  action={async () => {
                    "use server";
                    const result = await assignDeliveryAction(delivery.id);
                    if (result?.error === "Não autorizado.") {
                      redirect("/login?callbackUrl=%2Fentregas%2Fdisponiveis");
                    }
                  }}
                >
                  <button className="rounded-md bg-black px-3 py-1.5 text-sm font-medium text-white">
                    Assumir entrega
                  </button>
                </form>
              ) : (
                <>
                  {delivery.status === "ASSIGNED" && (
                    <form
                      action={async () => {
                        "use server";
                        const result = await updateDeliveryStatusAction(
                          delivery.id,
                          "OUT_FOR_DELIVERY",
                        );
                        if (result?.error === "Não autorizado.") {
                          redirect("/login?callbackUrl=%2Fentregas%2Fminhas");
                        }
                      }}
                    >
                      <button className="rounded-md bg-purple-600 px-3 py-1.5 text-sm font-medium text-white">
                        Iniciar entrega
                      </button>
                    </form>
                  )}
                  {delivery.status === "OUT_FOR_DELIVERY" && (
                    <>
                      <form
                        action={async () => {
                          "use server";
                          const result = await updateDeliveryStatusAction(
                            delivery.id,
                            "DELIVERED",
                          );
                          if (result?.error === "Não autorizado.") {
                            redirect("/login?callbackUrl=%2Fentregas%2Fminhas");
                          }
                        }}
                      >
                        <button className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white">
                          Marcar como entregue
                        </button>
                      </form>
                      <form
                        action={async () => {
                          "use server";
                          const result = await updateDeliveryStatusAction(
                            delivery.id,
                            "FAILED",
                          );
                          if (result?.error === "Não autorizado.") {
                            redirect("/login?callbackUrl=%2Fentregas%2Fminhas");
                          }
                        }}
                      >
                        <button className="rounded-md border px-3 py-1.5 text-sm font-medium text-red-600">
                          Registrar falha
                        </button>
                      </form>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
      </div>}

      {view === "relation" && deliveries.length > 0 && (
        <section className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="border-l-4 border-slate-700 bg-white px-4 py-3">
              <p className="text-sm text-slate-600">Pedidos para separar</p>
              <p className="mt-1 text-2xl font-semibold text-slate-950">{deliveries.length}</p>
            </div>
            <div className="border-l-4 border-sky-700 bg-white px-4 py-3">
              <p className="text-sm text-slate-600">Linhas inteiras</p>
              <p className="mt-1 text-2xl font-semibold text-slate-950">{relationWholeLines}</p>
            </div>
            <div className="border-l-4 border-amber-500 bg-white px-4 py-3">
              <p className="text-sm text-slate-600">Linhas fracionadas</p>
              <p className="mt-1 text-2xl font-semibold text-slate-950">{relationFractionalLines}</p>
            </div>
          </div>

          <div className="border-y border-slate-200 py-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  Relação consolidada para separação
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Quantidades agrupadas por produto e unidade, sem misturar inteiros e frações.
                </p>
              </div>
              <span className="text-sm text-slate-500">
                {relationWholeLines + relationFractionalLines} linhas de produto
              </span>
            </div>

            {relationItems.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Os pedidos atribuídos ainda não possuem itens.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="border-b border-slate-200 text-left text-slate-500">
                    <tr>
                      <th className="py-3 pr-4 text-right font-medium">Quantidade</th>
                      <th className="px-4 py-3 font-medium">Unidade</th>
                      <th className="px-4 py-3 font-medium">Descrição</th>
                      <th className="py-3 pl-4 text-right font-medium">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {relationItems.map((item) => (
                      <tr key={`${item.productId}:${item.unit}`} className="border-b border-slate-100 last:border-0">
                        <td className="py-3 pr-4 text-right tabular-nums">
                          <span className="font-semibold">
                            {formatQuantity(item.wholeQuantity + item.fractionalQuantity)}
                          </span>
                          <span className="block text-xs text-slate-500">
                            Inteiros: {formatQuantity(item.wholeQuantity)} ({item.wholeLines})
                            {' · '}Fracionados: {formatQuantity(item.fractionalQuantity)} ({item.fractionalLines})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{item.unit}</td>
                        <th scope="row" className="px-4 py-3 text-left font-medium text-slate-900">
                          {item.productName}
                        </th>
                        <td className="py-3 pl-4 text-right font-medium">
                          {formatBRL(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
