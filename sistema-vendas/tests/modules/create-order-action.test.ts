import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateItemPrice,
  resolveQuantityDiscountPercents,
} from "@/lib/pricing";
import { createOrderAction } from "@/app/pedidos/novo/actions";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("@/lib/pricing", () => {
  const actual = jest.requireActual("@/lib/pricing");
  return {
    ...actual,
    calculateItemPrice: jest.fn(),
    resolveQuantityDiscountPercents: jest.fn(),
  };
});
jest.mock("@/lib/prisma", () => ({
  prisma: {
    product: { findMany: jest.fn(), findUnique: jest.fn() },
    quantityDiscount: { findMany: jest.fn() },
    order: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  },
}));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);
const mockedCalculateItemPrice = jest.mocked(calculateItemPrice);
const mockedResolveDiscounts = jest.mocked(resolveQuantityDiscountPercents);

const txClient = {
  order: { findMany: jest.fn(), create: jest.fn() },
  stockMovement: { create: jest.fn() },
  delivery: { create: jest.fn() },
  auditLog: { create: jest.fn() },
};

describe("createOrderAction", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedAuth.mockResolvedValue({
      user: { id: "seller-1", role: "VENDEDOR" },
    } as never);
    mockedPrisma.product.findMany.mockResolvedValue([
      {
        id: "product-1",
        categoryId: "cat-1",
        unit: "UN",
        purchaseUnit: null,
        unitsPerPurchaseUnit: null,
      },
    ] as never);
    mockedPrisma.product.findUnique.mockResolvedValue({
      unit: "UN",
      purchaseUnit: null,
      unitsPerPurchaseUnit: null,
    } as never);
    mockedPrisma.quantityDiscount.findMany.mockResolvedValue([] as never);
    mockedResolveDiscounts.mockReturnValue([0]);
    mockedCalculateItemPrice.mockResolvedValue({
      productId: "product-1",
      productName: "Produto 1",
      quantity: 2,
      basePrice: 50,
      defaultMarginPercent: 20,
      marginPercent: 20,
      discountPercent: 0,
      unitPrice: 60,
      total: 120,
      standardPrice: 60,
      priceWasEdited: false,
      stockOk: true,
      availableStock: 10,
    } as never);
    txClient.order.findMany.mockResolvedValue([] as never);
    txClient.order.create.mockResolvedValue({ id: "order-1" } as never);
    txClient.stockMovement.create.mockResolvedValue({} as never);
    txClient.delivery.create.mockResolvedValue({} as never);
    txClient.auditLog.create.mockResolvedValue({} as never);
    mockedPrisma.$transaction.mockImplementation(
      (async (callback: (tx: typeof txClient) => Promise<unknown>) =>
        callback(txClient)) as never,
    );
  });

  it("salva deliveryDate convertida no fuso de Sao Paulo quando informada", async () => {
    const result = await createOrderAction({
      customerId: "customer-1",
      deliveryDate: "2026-12-10T14:30",
      items: [{ productId: "product-1", quantity: 2 }],
    });

    expect(result).toEqual({ success: true, orderId: "order-1" });
    expect(txClient.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deliveryDate: new Date("2026-12-10T17:30:00.000Z"),
        }),
      }),
    );
  });

  it("salva deliveryDate como null quando omitida", async () => {
    const result = await createOrderAction({
      customerId: "customer-1",
      items: [{ productId: "product-1", quantity: 2 }],
    });

    expect(result).toEqual({ success: true, orderId: "order-1" });
    expect(txClient.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          deliveryDate: null,
        }),
      }),
    );
  });

  it("retorna erro e nao abre transacao quando deliveryDate e invalida", async () => {
    const result = await createOrderAction({
      customerId: "customer-1",
      deliveryDate: "2026-02-30T10:00",
      items: [{ productId: "product-1", quantity: 2 }],
    });

    expect(result).toEqual({ error: "Data e horário de entrega inválidos." });
    expect(mockedPrisma.$transaction).not.toHaveBeenCalled();
  });
});
