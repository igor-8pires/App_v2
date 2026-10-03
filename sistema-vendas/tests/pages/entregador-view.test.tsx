import { render, screen } from "@testing-library/react";
import { EntregadorView } from "@/app/entregas/entregador-view";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/prisma", () => ({
  prisma: { delivery: { findMany: jest.fn() } },
}));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));
jest.mock("@/app/entregas/actions", () => ({
  assignDeliveryAction: jest.fn(),
  updateDeliveryStatusAction: jest.fn(),
}));

const mockedPrisma = jest.mocked(prisma);

describe("relacao de itens do entregador", () => {
  beforeEach(() => jest.clearAllMocks());

  it("consolida a quantidade por produto e unidade e separa fracionados", async () => {
    mockedPrisma.delivery.findMany.mockResolvedValue([
      {
        id: "delivery-1",
        status: "ASSIGNED",
        order: {
          items: [
            {
              id: "item-kg",
              productId: "product-1",
              quantity: 18,
              enteredQuantity: 1.5,
              enteredUnit: "KG",
              total: 30,
              product: { name: "Queijo", unit: "UN" },
            },
            {
              id: "item-un",
              productId: "product-1",
              quantity: 3,
              enteredQuantity: 3,
              enteredUnit: "UN",
              total: 15,
              product: { name: "Queijo", unit: "UN" },
            },
          ],
        },
      },
    ] as never);

    render(await EntregadorView({ entregadorId: "courier-1", view: "relation" }));

    expect(screen.getByText("Linhas inteiras").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Linhas fracionadas").nextElementSibling).toHaveTextContent("1");
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent(/1,5/);
    expect(rows[1]).toHaveTextContent("KG");
    expect(rows[1]).toHaveTextContent("Queijo");
    expect(rows[1]).toHaveTextContent(/30,00/);
    expect(rows[2]).toHaveTextContent(/^3/);
    expect(rows[2]).toHaveTextContent("UN");
    expect(rows[2]).toHaveTextContent("Queijo");
    expect(rows[2]).toHaveTextContent(/15,00/);
  });
});