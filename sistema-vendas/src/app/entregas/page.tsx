// src/app/entregas/page.tsx
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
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

export default async function EntregasPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role === "VENDEDOR") redirect("/pedidos");

  if (session.user.role === "ENTREGADOR") {
    return <EntregadorView entregadorId={session.user.id} />;
  }

  // ADMIN: visão geral de todas as entregas
  const deliveries = await prisma.delivery.findMany({
    include: {
      order: { include: { customer: true } },
      courier: true,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">Entregas</h1>
      <div className="mt-6 overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="border-b bg-gray-50 text-left text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Entregador</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Atribuída em</th>
              <th className="px-4 py-3 font-medium">Entregue em</th>
            </tr>
          </thead>
          <tbody>
            {deliveries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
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

async function EntregadorView({ entregadorId }: { entregadorId: string }) {
  const [available, mine] = await Promise.all([
    prisma.delivery.findMany({
      where: { courierId: null, status: "ASSIGNED" },
      include: {
        order: {
          include: { customer: true, items: { include: { product: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.delivery.findMany({
      where: { courierId: entregadorId, status: { in: ["ASSIGNED", "OUT_FOR_DELIVERY"] } },
      include: {
        order: {
          include: { customer: true, items: { include: { product: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const consolidatedItems = new Map<
    string,
    { productName: string; quantity: number; total: number }
  >();

  for (const delivery of mine) {
    for (const item of delivery.order.items) {
      const current = consolidatedItems.get(item.productId);
      consolidatedItems.set(item.productId, {
        productName: item.product.name,
        quantity: (current?.quantity ?? 0) + item.quantity,
        total: (current?.total ?? 0) + item.total,
      });
    }
  }

  return (
    <main className="p-8 space-y-10">
      <div>
        <h1 className="text-2xl font-semibold">Minhas entregas</h1>

        {mine.length === 0 && (
          <p className="mt-4 text-sm text-gray-400">
            Você ainda não assumiu nenhuma entrega.
          </p>
        )}

        <div className="mt-4 space-y-3">
          {mine.map((delivery) => (
            <div
              key={delivery.id}
              className="flex items-center justify-between rounded-lg border bg-white p-4"
            >
              <div>
                <p className="font-medium">{delivery.order.customer.name}</p>
                <p className="text-sm text-gray-500">
                  {delivery.order.customer.address ?? "Endereço não informado"}
                </p>
                <div className="mt-3 border-t pt-3 text-sm text-gray-600">
                  <p className="font-medium text-gray-800">Itens</p>
                  {delivery.order.items.map((item) => (
                    <p key={item.id}>
                      {item.quantity}x {item.product.name} — {formatBRL(item.total)}
                    </p>
                  ))}
                  <p className="mt-1 font-medium text-gray-800">
                    Total: {formatBRL(delivery.order.total)}
                  </p>
                </div>
                <span
                  className={`mt-1 inline-block rounded-full px-2 py-1 text-xs font-medium ${statusColors[delivery.status]}`}
                >
                  {statusLabels[delivery.status]}
                </span>
              </div>

              <div className="flex gap-2">
                {delivery.status === "ASSIGNED" && (
                  <form
                    action={async () => {
                      "use server";
                      const result = await updateDeliveryStatusAction(
                        delivery.id,
                        "OUT_FOR_DELIVERY",
                      );
                      if (result?.error === "Não autorizado.") {
                        redirect("/login?callbackUrl=%2Fentregas");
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
                          redirect("/login?callbackUrl=%2Fentregas");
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
                          redirect("/login?callbackUrl=%2Fentregas");
                        }
                      }}
                    >
                      <button className="rounded-md border px-3 py-1.5 text-sm font-medium text-red-600">
                        Registrar falha
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        {mine.length > 0 && (
          <section className="mt-8 rounded-lg border bg-white p-4">
            <h2 className="text-lg font-medium">Relação consolidada das entregas assumidas</h2>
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
      </div>

      <div>
        <h2 className="text-lg font-medium">Entregas disponíveis</h2>
        <p className="text-sm text-gray-500">
          Ainda sem entregador — clique para assumir.
        </p>

        {available.length === 0 && (
          <p className="mt-4 text-sm text-gray-400">
            Nenhuma entrega disponível no momento.
          </p>
        )}

        <div className="mt-4 space-y-3">
          {available.map((delivery) => (
            <div
              key={delivery.id}
              className="flex items-center justify-between rounded-lg border bg-white p-4"
            >
              <div>
                <p className="font-medium">{delivery.order.customer.name}</p>
                <p className="text-sm text-gray-500">
                  {delivery.order.customer.address ?? "Endereço não informado"}
                </p>
                <div className="mt-3 border-t pt-3 text-sm text-gray-600">
                  <p className="font-medium text-gray-800">Itens</p>
                  {delivery.order.items.map((item) => (
                    <p key={item.id}>
                      {item.quantity}x {item.product.name} — {formatBRL(item.total)}
                    </p>
                  ))}
                  <p className="mt-1 font-medium text-gray-800">
                    Total: {formatBRL(delivery.order.total)}
                  </p>
                </div>
              </div>

              <form
                action={async () => {
                  "use server";
                  const result = await assignDeliveryAction(delivery.id);
                  if (result?.error === "Não autorizado.") {
                    redirect("/login?callbackUrl=%2Fentregas");
                  }
                }}
              >
                <button className="rounded-md bg-black px-3 py-1.5 text-sm font-medium text-white">
                  Assumir entrega
                </button>
              </form>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
