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
    { productName: string; quantity: number; total: number }
  >();

  if (view === "relation") {
    for (const delivery of deliveries) {
      if (delivery.status !== "ASSIGNED") continue;
      for (const item of delivery.order.items) {
        const current = consolidatedItems.get(item.productId);
        consolidatedItems.set(item.productId, {
          productName: item.product.name,
          quantity: (current?.quantity ?? 0) + item.quantity,
          total: (current?.total ?? 0) + item.total,
        });
      }
    }
  }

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
                {delivery.order.items.map((item) => (
                  <p key={item.id}>
                    {item.quantity}x {item.product.name} - {formatBRL(item.total)}
                  </p>
                ))}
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
        <section className="rounded-lg border bg-white p-4">
          <h2 className="text-lg font-medium">
            Relação dos pedidos assumidos e ainda não iniciados
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50 text-left text-gray-500">
                <tr>
                  <th className="px-3 py-2 font-medium">Item</th>
                  <th className="px-3 py-2 font-medium">Quantidade total</th>
                  <th className="px-3 py-2 font-medium">Valor total</th>
                </tr>
              </thead>
              <tbody>
                {[...consolidatedItems.values()].map((item) => (
                  <tr key={item.productName} className="border-b last:border-0">
                    <td className="px-3 py-2">{item.productName}</td>
                    <td className="px-3 py-2">{item.quantity}</td>
                    <td className="px-3 py-2 font-medium">{formatBRL(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
