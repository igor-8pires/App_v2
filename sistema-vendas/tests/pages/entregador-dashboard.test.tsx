import { render, screen } from "@testing-library/react";
import { EntregadorDashboard } from "@/app/dashboard/entregador-dashboard";

describe("dashboard do entregador", () => {
  it("separa quantidades inteiras e fracionadas sem misturar unidades", () => {
    render(
      <EntregadorDashboard
        deliveries={[
          {
            id: "delivery-1",
            orderId: "order-1",
            status: "ASSIGNED",
            customerName: "Cliente 1",
            address: "Rua A",
            items: [
              {
                id: "item-1",
                productName: "Queijo",
                quantity: 1.5,
                unit: "KG",
                total: 30,
              },
              {
                id: "item-2",
                productName: "Leite",
                quantity: 2,
                unit: "UN",
                total: 10,
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByText("Linhas fracionadas").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Linhas inteiras").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Queijo").closest("li")).toHaveTextContent(/1,5.*KG.*30,00/);
    expect(screen.getByText("Leite").closest("li")).toHaveTextContent(/2.*UN.*10,00/);
  });
});