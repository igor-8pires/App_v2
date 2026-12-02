import { render, screen } from "@testing-library/react";
import { PedidoPrint } from "@/modules/impressao/PedidoPrint";

describe("PedidoPrint", () => {
  it("exibe data e horario de entrega quando informados", () => {
    render(
      <PedidoPrint
        pedido={{
          numero: "3XCIAI",
          data: new Date("2026-12-01T22:32:38-03:00"),
          dataEntrega: new Date("2026-12-10T17:30:00.000Z"),
          tipo: "PEDIDO",
          cliente: {
            nome: "Teste",
            endereco: "Rua 1",
            cidade: "Pirassununga",
            telefone: "1221",
          },
          vendedor: "Admin Teste",
          itens: [
            {
              nome: "teste",
              unidade: "UN",
              quantidade: 12,
              precoUnitario: 1.65,
              total: 19.8,
            },
          ],
          subtotal: 19.8,
          desconto: 0,
          total: 19.8,
        }}
      />,
    );

    expect(screen.getByText("Entrega:")).toBeInTheDocument();
    expect(screen.getByText("10/12/2026")).toBeInTheDocument();
    expect(screen.getByText("Horário:")).toBeInTheDocument();
    expect(screen.getByText("14:30")).toBeInTheDocument();
  });
});
