import { getInventoryMetrics, getInventorySummary } from "@/modules/inventory/queries";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/prisma", () => ({
  prisma: { product: { findMany: jest.fn() } },
}));

const mockedPrisma = jest.mocked(prisma);

const products = [
  {
    id: "p-1",
    name: "Arroz",
    sku: "AR-1",
    costPrice: "5.5",
    category: { name: "Alimentos" },
    stockMovements: [
      { type: "IN", quantity: 12 },
      { type: "OUT", quantity: 2 },
    ],
  },
  {
    id: "p-2",
    name: "Feijao",
    sku: "FE-1",
    costPrice: 8,
    category: null,
    stockMovements: [{ type: "OUT", quantity: 3 }],
  },
];

describe("consultas de inventario", () => {
  beforeEach(() => {
    mockedPrisma.product.findMany.mockResolvedValue(products as never);
  });

  it("consolida saldo, status e valor por produto", async () => {
    await expect(getInventorySummary()).resolves.toEqual([
      expect.objectContaining({
        productName: "Arroz",
        currentStock: 10,
        status: "LOW_STOCK",
        totalStockValue: 55,
      }),
      expect.objectContaining({
        productName: "Feijao",
        currentStock: -3,
        status: "OUT_OF_STOCK",
        totalStockValue: 0,
        categoryName: "Sem categoria",
      }),
    ]);
  });

  it("calcula metricas sem contar estoque negativo", async () => {
    await expect(getInventoryMetrics()).resolves.toEqual({
      totalProducts: 2,
      totalItemsInStock: 10,
      lowStockCount: 1,
      outOfStockCount: 1,
      totalStockValue: 55,
    });
  });
});