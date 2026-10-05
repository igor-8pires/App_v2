import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateDeliveryStatusAction } from "@/app/entregas/actions";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    delivery: { findUnique: jest.fn(), update: jest.fn() },
    order: { findUnique: jest.fn() },
    auditLog: { create: jest.fn() },
  },
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);

describe("conclusão da entrega", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockResolvedValue({
      user: { id: "courier-1", role: "ENTREGADOR" },
    } as never);
    mockedPrisma.delivery.findUnique.mockResolvedValue({
      id: "delivery-1",
      orderId: "order-1",
      courierId: "courier-1",
      status: "OUT_FOR_DELIVERY",
    } as never);
    mockedPrisma.order.findUnique.mockResolvedValue({
      total: 100,
      payments: [{ amount: 40 }],
    } as never);
    mockedPrisma.delivery.update.mockResolvedValue({} as never);
    mockedPrisma.auditLog.create.mockResolvedValue({} as never);
  });

  it("bloqueia a conclusão enquanto houver saldo pendente", async () => {
    const result = await updateDeliveryStatusAction("delivery-1", "DELIVERED");

    expect(result).toEqual({
      error: "Registre o pagamento total antes de marcar a entrega como concluída.",
    });
    expect(mockedPrisma.delivery.update).not.toHaveBeenCalled();
  });

  it("conclui a entrega quando o pedido está totalmente pago", async () => {
    mockedPrisma.order.findUnique.mockResolvedValue({
      total: 100,
      payments: [{ amount: 100 }],
    } as never);

    const result = await updateDeliveryStatusAction("delivery-1", "DELIVERED");

    expect(result).toEqual({ success: true });
    expect(mockedPrisma.delivery.update).toHaveBeenCalledWith({
      where: { id: "delivery-1" },
      data: expect.objectContaining({ status: "DELIVERED" }),
    });
  });
});