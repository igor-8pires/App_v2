import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordPaymentAction } from "@/modules/payments/actions";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: { $transaction: jest.fn() },
}));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));

const mockedAuth = jest.mocked(auth);
const mockedTransaction = jest.mocked(prisma.$transaction);

const transactionClient = {
  order: { findUnique: jest.fn() },
  delivery: { findFirst: jest.fn() },
  payment: { aggregate: jest.fn(), create: jest.fn() },
  auditLog: { create: jest.fn() },
};

describe("registro de pagamento pelo entregador", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockResolvedValue({
      user: { id: "courier-1", role: "ENTREGADOR" },
    } as never);
    transactionClient.order.findUnique.mockResolvedValue({
      id: "order-1",
      sellerId: "seller-1",
      status: "CONFIRMED",
      total: 100,
    } as never);
    transactionClient.delivery.findFirst.mockResolvedValue({ id: "delivery-1" } as never);
    transactionClient.payment.aggregate.mockResolvedValue({ _sum: { amount: 0 } } as never);
    transactionClient.payment.create.mockResolvedValue({} as never);
    transactionClient.auditLog.create.mockResolvedValue({} as never);
    mockedTransaction.mockImplementation(
      (async (callback: (client: typeof transactionClient) => Promise<unknown>) =>
        callback(transactionClient)) as never,
    );
  });

  it("registra recebimento para uma entrega atribuída ao entregador", async () => {
    const result = await recordPaymentAction({
      orderId: "order-1",
      method: "PIX",
      amount: 25,
    });

    expect(result).toEqual({ success: true });
    expect(transactionClient.delivery.findFirst).toHaveBeenCalledWith({
      where: {
        orderId: "order-1",
        courierId: "courier-1",
        status: { in: ["ASSIGNED", "OUT_FOR_DELIVERY"] },
      },
      select: { id: true },
    });
    expect(transactionClient.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: "order-1",
        recordedById: "courier-1",
        method: "PIX",
        amount: 25,
        status: "PAID",
      }),
    });
  });
});