import { render, screen, within } from "@testing-library/react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DeliveryRouteReportPage from "@/app/entregas/relatorio/page";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findMany: jest.fn() },
    delivery: { findMany: jest.fn() },
  },
}));
jest.mock("@/app/entregas/report-print-button", () => ({
  ReportPrintButton: () => <button>Imprimir relatório</button>,
}));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);

describe("relatório de rota do entregador", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    } as never);
    mockedPrisma.user.findMany.mockResolvedValue([
      { id: "courier-1", name: "Ana Entregadora" },
    ] as never);
    mockedPrisma.delivery.findMany.mockResolvedValue([
      {
        id: "delivery-1",
        orderId: "order-1",
        startedAt: new Date("2026-10-05T12:00:00.000Z"),
        deliveredAt: new Date("2026-10-05T14:00:00.000Z"),
        courier: { id: "courier-1", name: "Ana Entregadora" },
        order: {
          deliveryDate: new Date("2026-10-05T13:00:00.000Z"),
          customer: { name: "Mercado Central", address: "Rua A" },
          payments: [
            {
              id: "payment-pix",
              method: "PIX",
              amount: 30,
              paidAt: new Date("2026-10-05T13:00:00.000Z"),
              recordedBy: { name: "Ana Entregadora" },
            },
            {
              id: "payment-cash",
              method: "DINHEIRO",
              amount: 20,
              paidAt: new Date("2026-10-05T13:30:00.000Z"),
              recordedBy: { name: "Ana Entregadora" },
            },
          ],
        },
      },
    ] as never);
  });

  it("separa valores por método e consulta a rota e os pagamentos do dia", async () => {
    render(
      await DeliveryRouteReportPage({
        searchParams: Promise.resolve({ date: "2026-10-05", courierId: "courier-1" }),
      }),
    );

    expect(screen.getAllByText("PIX")).toHaveLength(2);
    expect(screen.getAllByText("Dinheiro")).toHaveLength(2);
    const paymentSummary = within(
      screen.getByRole("region", { name: "Resumo de pagamentos" }),
    );
    expect(paymentSummary.getByText("R$ 30,00")).toBeInTheDocument();
    expect(paymentSummary.getByText("R$ 20,00")).toBeInTheDocument();
    expect(paymentSummary.getByText("R$ 50,00")).toBeInTheDocument();
    expect(screen.getByText("Mercado Central")).toBeInTheDocument();
    expect(screen.getByText(/Prevista: 05\/10\/2026.*10:00/)).toBeInTheDocument();
    expect(screen.getAllByText("Ana Entregadora").length).toBeGreaterThan(1);

    expect(mockedPrisma.delivery.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "DELIVERED",
          courierId: "courier-1",
          deliveredAt: {
            gte: new Date("2026-10-05T03:00:00.000Z"),
            lt: new Date("2026-10-06T03:00:00.000Z"),
          },
        }),
      }),
    );
  });
});