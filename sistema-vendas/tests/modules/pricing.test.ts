import {
  calculateFinalPrice,
  getQuantityDiscountPercent,
  getProductStock,
  resolveQuantityDiscountPercents,
  resolveMarginPercent,
} from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    stockMovement: { findMany: jest.fn() },
    quantityDiscount: { findFirst: jest.fn() },
  },
}));

const mockedPrisma = jest.mocked(prisma, { shallow: false });

describe("regras de precificacao", () => {
  it("calcula preco com margem e desconto", () => {
    expect(
      calculateFinalPrice({
        basePrice: 100,
        marginPercent: 20,
        discountPercent: 10,
      }),
    ).toEqual({ precoComMargem: 120, unitPrice: 108 });
  });

  it("usa a margem padrao quando nenhuma margem e informada", () => {
    expect(
      resolveMarginPercent({
        sellerConfig: {
          defaultMarginPercent: 15,
          minMarginPercent: 10,
          maxMarginPercent: 25,
          allowOrderMarginChange: true,
        },
      }),
    ).toBe(15);
  });

  it("rejeita margem fora dos limites do vendedor", () => {
    expect(() =>
      resolveMarginPercent({
        sellerConfig: {
          defaultMarginPercent: 15,
          minMarginPercent: 10,
          maxMarginPercent: 25,
          allowOrderMarginChange: true,
        },
        requestedMarginPercent: 30,
      }),
    ).toThrow("Margem deve estar entre 10% e 25%.");
  });

  it("calcula estoque tratando saidas como subtracao", async () => {
    mockedPrisma.stockMovement.findMany.mockResolvedValue([
      { type: "IN", quantity: 20 },
      { type: "OUT", quantity: 7 },
      { type: "ADJUSTMENT", quantity: -2 },
    ] as never);

    await expect(getProductStock("product-1")).resolves.toBe(11);
  });

  it("aplica a faixa ativa do vendedor que inclui a quantidade", async () => {
    mockedPrisma.quantityDiscount.findFirst.mockResolvedValue({
      discountPercent: 8,
    } as never);

    await expect(getQuantityDiscountPercent("seller-1", 12)).resolves.toBe(8);
    expect(mockedPrisma.quantityDiscount.findFirst).toHaveBeenCalledWith({
      where: {
        sellerId: "seller-1",
        active: true,
        minQuantity: { lte: 12 },
        OR: [{ maxQuantity: null }, { maxQuantity: { gte: 12 } }],
      },
      orderBy: { minQuantity: "desc" },
    });
  });

  it("soma quantidades compatíveis na faixa da categoria e prioriza faixa do produto", () => {
    const items = [
      {
        productId: "product-1",
        categoryId: "category-1",
        baseUnit: "UN",
        purchaseUnit: "CAIXA",
        unitsPerPurchaseUnit: 10,
        baseQuantity: 60,
      },
      {
        productId: "product-2",
        categoryId: "category-1",
        baseUnit: "UN",
        purchaseUnit: "CAIXA",
        unitsPerPurchaseUnit: 20,
        baseQuantity: 80,
      },
    ];
    const rules = [
      {
        categoryId: "category-1",
        productId: null,
        baseUnit: "UN",
        unit: "CAIXA",
        minQuantity: 5,
        maxQuantity: 10,
        discountPercent: 10,
      },
      {
        categoryId: null,
        productId: "product-2",
        baseUnit: "UN",
        unit: "CAIXA",
        minQuantity: 1,
        maxQuantity: 5,
        discountPercent: 15,
      },
    ];

    expect(resolveQuantityDiscountPercents(rules, items)).toEqual([10, 15]);
  });
});