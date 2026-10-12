// src/app/pedidos/page.tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OfflineSnapshotWriter } from "@/components/offline-session";
import { OrdersList } from "./orders-list";



export default async function PedidosPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  // ENTREGADOR não lida com pedidos diretamente, só com entregas
  if (session.user.role === "ENTREGADOR") {
    redirect("/entregas");
  }

  const isAdmin = session.user.role === "ADMIN";

  const orders = await prisma.order.findMany({
    where: isAdmin ? {} : { sellerId: session.user.id },
    include: {
      customer: true,
      seller: true,
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <main className="p-8">
      <OfflineSnapshotWriter
        userId={session.user.id}
        role={session.user.role}
        route="/pedidos"
        data={orders.map((order) => ({
          id: order.id,
          customerName: order.customer.name,
          sellerName: order.seller.name,
          status: order.status,
          total: order.total,
          createdAt: order.createdAt.toISOString(),
        }))}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Pedidos</h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/entregas/romaneio"
            className="rounded-md border px-4 py-2 text-sm font-medium"
          >
            Imprimir romaneio
          </Link>
          <Link
            href="/pedidos/novo"
            className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white"
          >
            Novo pedido
          </Link>
        </div>
      </div>

      <OrdersList
        orders={orders.map((order) => ({
          id: order.id,
          customerName: order.customer.name,
          sellerName: order.seller.name,
          status: order.status,
          total: Number(order.total),
          createdAt: order.createdAt.toISOString(),
        }))}
        isAdmin={isAdmin}
        userId={session.user.id}
      />
    </main>
  );
}
