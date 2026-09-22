// src/app/dashboard/page.tsx
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminDashboard } from "@/app/dashboard/admin-dashboard";
import { VendedorDashboard } from "@/app/dashboard/vendedor-dashboard";
import { EntregadorDashboard } from "@/app/dashboard/entregador-dashboard";

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <main className="p-8">
      {session.user.role === "ADMIN" && <AdminDashboard />}
      {session.user.role === "VENDEDOR" && <VendedorDashboard />}
      {session.user.role === "ENTREGADOR" && <EntregadorDashboard />}
    </main>
  );
}
