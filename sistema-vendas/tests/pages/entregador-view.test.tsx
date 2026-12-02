import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EntregadorView } from "@/app/entregas/entregador-view";
import { prisma } from "@/lib/prisma";
import {
  recordDeliveryItemOccurrenceAction,
  updateDeliveryItemCheckAction,
} from "@/app/entregas/actions";

jest.mock("@/lib/prisma", () => ({
  prisma: { delivery: { findMany: jest.fn() } },
}));
jest.mock("next/navigation", () => ({ redirect: jest.fn(), useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("@/app/entregas/actions", () => ({
  assignDeliveryAction: jest.fn(),
  updateDeliveryStatusAction: jest.fn(),
  recordDeliveryItemOccurrenceAction: jest.fn(),
  updateDeliveryItemCheckAction: jest.fn(),
}));

const mockedPrisma = jest.mocked(prisma);
const mockedRecordOccurrence = jest.mocked(recordDeliveryItemOccurrenceAction);
const mockedUpdateCheck = jest.mocked(updateDeliveryItemCheckAction);

describe("relacao de itens do entregador", () => {
  beforeEach(() => jest.clearAllMocks());

  it("mostra o atalho de pagamento antes de concluir uma entrega com saldo", async () => {
    mockedPrisma.delivery.findMany.mockResolvedValue([
      {
        id: "delivery-1",
        status: "OUT_FOR_DELIVERY",
        occurrences: [],
        order: {
          id: "order-1",
          total: 100,
          payments: [{ amount: 25 }],
          customer: { name: "Cliente 1", address: null, phone: null },
          items: [],
        },
      },
    ] as never);

    render(await EntregadorView({ entregadorId: "courier-1", view: "mine" }));

    const paymentLink = screen.getByRole("link", { name: "Registrar pagamento" });
    const deliveredButton = screen.getByRole("button", { name: "Marcar como entregue" });
    expect(paymentLink).toHaveAttribute("href", "/pedidos/order-1#pagamentos");
    expect(deliveredButton).toBeDisabled();
    expect(
      paymentLink.compareDocumentPosition(deliveredButton) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("libera a conclusão da entrega quando o pedido está totalmente pago", async () => {
    mockedPrisma.delivery.findMany.mockResolvedValue([
      {
        id: "delivery-1",
        status: "OUT_FOR_DELIVERY",
        occurrences: [],
        order: {
          id: "order-1",
          total: 100,
          payments: [{ amount: 100 }],
          customer: { name: "Cliente 1", address: null, phone: null },
          items: [],
        },
      },
    ] as never);

    render(await EntregadorView({ entregadorId: "courier-1", view: "mine" }));

    expect(screen.queryByRole("link", { name: "Registrar pagamento" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Marcar como entregue" })).toBeEnabled();
  });

  it("consolida produtos entre pedidos na unidade de compra e mantém check e observação", async () => {
    mockedRecordOccurrence.mockResolvedValue({ success: true });
    mockedUpdateCheck.mockResolvedValue({ success: true });
    mockedPrisma.delivery.findMany.mockResolvedValue([
      {
        id: "delivery-1",
        status: "ASSIGNED",
        occurrences: [],
        order: {
          id: "order-1",
          customer: { name: "Cliente 1", address: null },
          items: [
            {
              id: "item-un",
              productId: "product-1",
              quantity: 6,
              enteredQuantity: 6,
              enteredUnit: "UN",
              checkedForDelivery: false,
              total: 30,
              product: {
                name: "Jaboti 2L",
                unit: "UN",
                purchaseUnit: "FARDO",
                unitsPerPurchaseUnit: 6,
              },
            },
            {
              id: "item-ten-units",
              productId: "product-2",
              quantity: 10,
              enteredQuantity: 10,
              enteredUnit: "UN",
              checkedForDelivery: false,
              total: 50,
              product: {
                name: "Produto com 10 unidades",
                unit: "UN",
                purchaseUnit: "FARDO",
                unitsPerPurchaseUnit: 6,
              },
            },
            {
              id: "item-seven-units",
              productId: "product-3",
              quantity: 7,
              enteredQuantity: 7,
              enteredUnit: "UN",
              checkedForDelivery: false,
              total: 35,
              product: {
                name: "Produto com 7 unidades",
                unit: "UN",
                purchaseUnit: "FARDO",
                unitsPerPurchaseUnit: 6,
              },
            },
          ],
        },
      },
      {
        id: "delivery-2",
        status: "ASSIGNED",
        occurrences: [],
        order: {
          id: "order-2",
          customer: { name: "Cliente 2", address: null },
          items: [
            {
              id: "item-fardo",
              productId: "product-1",
              quantity: 6,
              enteredQuantity: 1,
              enteredUnit: "FARDO",
              checkedForDelivery: false,
              total: 30,
              product: {
                name: "Jaboti 2L",
                unit: "UN",
                purchaseUnit: "FARDO",
                unitsPerPurchaseUnit: 6,
              },
            },
          ],
        },
      },
    ] as never);

    render(await EntregadorView({ entregadorId: "courier-1", view: "relation" }));

    expect(screen.getAllByRole("checkbox", { name: "Conferido: Jaboti 2L" })).toHaveLength(1);
    expect(screen.getByText("2 FARDO")).toBeInTheDocument();
    expect(screen.getByText("1 FARDO + 4 UN")).toBeInTheDocument();
    expect(screen.getByText("1 FARDO + 1 UN")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Descrição" }).closest("table"))
      .toContainHTML('width: 66.666%');

    fireEvent.change(screen.getByRole("textbox", { name: "Observação: Jaboti 2L" }), {
      target: { value: "Falta de uma unidade" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Registrar" })[0]);
    await waitFor(() =>
      expect(mockedRecordOccurrence).toHaveBeenCalledWith({
        deliveryId: "delivery-1",
        orderItemId: "item-un",
        missing: true,
        note: "Falta de uma unidade",
      }),
    );
    expect(mockedRecordOccurrence).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("checkbox", { name: "Conferido: Jaboti 2L" }));
    await waitFor(() => {
      expect(mockedUpdateCheck).toHaveBeenCalledWith("delivery-1", "item-un", true);
      expect(mockedUpdateCheck).toHaveBeenCalledWith("delivery-2", "item-fardo", true);
    });
  });

  it("exibe a previsao de entrega nos cartoes e na relacao quando informada", async () => {
    mockedPrisma.delivery.findMany.mockResolvedValue([
      {
        id: "delivery-1",
        status: "ASSIGNED",
        occurrences: [],
        order: {
          id: "order-1",
          total: 100,
          deliveryDate: new Date("2026-12-10T17:30:00.000Z"),
          payments: [],
          customer: { name: "Cliente Data", address: "Rua X" },
          items: [
            {
              id: "item-1",
              productId: "product-1",
              quantity: 1,
              enteredQuantity: 1,
              enteredUnit: "UN",
              checkedForDelivery: false,
              total: 100,
              product: {
                name: "Produto 1",
                unit: "UN",
                purchaseUnit: null,
                unitsPerPurchaseUnit: null,
              },
            },
          ],
        },
      },
    ] as never);

    const { unmount } = render(
      await EntregadorView({ entregadorId: "courier-1", view: "mine" }),
    );
    expect(
      screen.getByText(/Entrega prevista: 10\/12\/2026.*14:30/),
    ).toBeInTheDocument();
    unmount();

    render(
      await EntregadorView({ entregadorId: "courier-1", view: "relation" }),
    );
    expect(screen.getByText("Previsão de entrega")).toBeInTheDocument();
    expect(
      screen.getByText(/Cliente Data: 10\/12\/2026.*14:30/),
    ).toBeInTheDocument();
  });
});