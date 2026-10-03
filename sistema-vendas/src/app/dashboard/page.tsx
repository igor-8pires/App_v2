// src/app/dashboard/page.tsx
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminDashboard } from "@/app/dashboard/admin-dashboard";
import { VendedorDashboard } from "@/app/dashboard/vendedor-dashboard";
import { EntregadorDashboard } from "./entregador-dashboard";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const courierDeliveries = session.user.role === "ENTREGADOR"
    ? await prisma.delivery.findMany({
        where: {
          courierId: session.user.id,
          status: { in: ["ASSIGNED", "OUT_FOR_DELIVERY"] },
        },
        include: {
          order: {
            include: {
              customer: { select: { name: true, address: true } },
              items: { include: { product: { select: { name: true, unit: true } } } },
            },
          },
        },
        orderBy: [{ status: "desc" }, { createdAt: "asc" }],
      })
    : [];

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
      {session.user.role === "ADMIN" && <AdminDashboard />}
      {session.user.role === "VENDEDOR" && <VendedorDashboard />}
      {session.user.role === "ENTREGADOR" && (
        <EntregadorDashboard
          deliveries={courierDeliveries.map((delivery) => ({
            id: delivery.id,
            orderId: delivery.order.id,
            status: delivery.status === "OUT_FOR_DELIVERY" ? "OUT_FOR_DELIVERY" : "ASSIGNED",
            customerName: delivery.order.customer.name,
            address: delivery.order.customer.address,
            items: delivery.order.items.map((item) => ({
              id: item.id,
              productName: item.product.name,
              quantity: item.enteredQuantity ?? item.quantity,
              unit: item.enteredUnit ?? item.product.unit,
              total: Number(item.total),
            })),
          }))}
        />
      )}
    </main>
  );
}
