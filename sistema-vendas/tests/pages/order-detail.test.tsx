import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import PedidoDetalhePage from "@/app/pedidos/[id]/page";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: { order: { findUnique: jest.fn() } },
}));
jest.mock("next/navigation", () => ({
  redirect: jest.fn(),
  notFound: jest.fn(),
}));
jest.mock("@/modules/payments/payment-panel", () => ({
  PaymentPanel: ({ canRecord }: { canRecord: boolean }) => (
    <div data-testid="payment-panel" data-can-record={canRecord} />
  ),
}));

const mockedAuth = jest.mocked(auth);
const mockedFindOrder = jest.mocked(prisma.order.findUnique);
const mockedRedirect = jest.mocked(redirect);

function makeOrder(marginPercent: number, total: number) {
  return {
    id: "order-1",
    sellerId: "seller-1",
    status: "CONFIRMED",
    defaultMarginPercent: 20,
    subtotal: 114,
    discount: 5,
    total,
    createdAt: new Date("2026-09-30T12:00:00Z"),
    updatedAt: new Date("2026-09-30T12:00:00Z"),
    customer: { name: "Cliente 1", address: null, phone: null },
    seller: { name: "Vendedor 1" },
    items: [
      {
        id: "item-1",
        enteredQuantity: 1,
        enteredUnit: "UN",
        quantity: 1,
        basePrice: 100,
        marginPercent,
        quantityDiscountPercent: 5,
        total,
        product: { name: "Produto 1", unit: "UN" },
      },
    ],
    deliveries: [],
  };
}

describe("detalhe do pedido", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockResolvedValue({
      user: { id: "seller-1", role: "VENDEDOR" },
    } as never);
  });

  it("oculta desconto quando só existe desconto por quantidade", async () => {
    mockedFindOrder.mockResolvedValue(makeOrder(20, 114) as never);

    render(await PedidoDetalhePage({ params: Promise.resolve({ id: "order-1" }) }));

    expect(screen.queryByText("Desconto")).not.toBeInTheDocument();
    expect(screen.queryByText("Subtotal")).not.toBeInTheDocument();
  });

  it("mostra desconto quando o preço foi reduzido abaixo do padrão", async () => {
    mockedFindOrder.mockResolvedValue(makeOrder(14, 108.3) as never);

    render(await PedidoDetalhePage({ params: Promise.resolve({ id: "order-1" }) }));

    expect(screen.getByText("Desconto")).toBeInTheDocument();
    expect(screen.getByText("Subtotal")).toBeInTheDocument();
    expect(screen.getByText(/114,00/)).toBeInTheDocument();
    expect(screen.getByText(/5,70/)).toBeInTheDocument();
    expect(mockedRedirect).not.toHaveBeenCalled();
  });

  it("permite ao entregador vinculado registrar pagamento em entrega atribuída", async () => {
    mockedAuth.mockResolvedValue({
      user: { id: "courier-1", role: "ENTREGADOR" },
    } as never);
    mockedFindOrder.mockResolvedValue({
      ...makeOrder(20, 100),
      deliveries: [
        { id: "delivery-1", courierId: "courier-1", status: "ASSIGNED", courier: null },
      ],
      payments: [],
    } as never);

    render(await PedidoDetalhePage({ params: Promise.resolve({ id: "order-1" }) }));

    expect(screen.getByTestId("payment-panel")).toHaveAttribute("data-can-record", "true");
    expect(screen.getByText("Data de entrega não informada")).toBeInTheDocument();
  });

  it("exibe data e horario de entrega previstos quando informados", async () => {
    mockedFindOrder.mockResolvedValue({
      ...makeOrder(20, 100),
      deliveryDate: new Date("2026-12-10T17:30:00.000Z"),
    } as never);

    render(await PedidoDetalhePage({ params: Promise.resolve({ id: "order-1" }) }));

    expect(
      screen.getByText(/Entrega prevista: 10\/12\/2026.*14:30/),
    ).toBeInTheDocument();
  });
});