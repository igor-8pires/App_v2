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
              },
              {
                id: "item-2",
                productName: "Leite",
                quantity: 2,
                unit: "UN",
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByText("Linhas fracionadas").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Linhas inteiras").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByRole("row", { name: /KG.*1,5 KG/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /UN.*2 UN/ })).toBeInTheDocument();
    expect(screen.getByText("1,5 KG", { selector: "span" })).toBeInTheDocument();
  });
});