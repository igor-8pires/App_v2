import { render, screen } from "@testing-library/react";
import { EntregadorDashboard } from "@/app/dashboard/entregador-dashboard";

describe("dashboard do entregador", () => {
  it("mantém os atalhos e omite resumos e entregas ativas", () => {
    render(<EntregadorDashboard />);

    expect(screen.getByRole("heading", { name: "Entregas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Minhas entregas/ })).toHaveAttribute(
      "href",
      "/entregas/minhas",
    );
    expect(screen.getByRole("link", { name: /Relação de itens/ })).toHaveAttribute(
      "href",
      "/entregas/relacao",
    );
    expect(screen.queryByText("Linhas fracionadas")).not.toBeInTheDocument();
    expect(screen.queryByText("Linhas inteiras")).not.toBeInTheDocument();
    expect(screen.queryByText("Quantidades para conferência")).not.toBeInTheDocument();
    expect(screen.queryByText("Entregas ativas")).not.toBeInTheDocument();
  });
});