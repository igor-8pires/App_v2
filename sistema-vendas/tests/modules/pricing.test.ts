import {
  calculateFinalPrice,
  getProductStock,
  resolveMarginPercent,
} from "@/lib/pricing";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    stockMovement: { findMany: jest.fn() },
  },
}));

const mockedPrisma = jest.mocked(prisma);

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
});