import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getOfflineSnapshots } from "@/modules/offline/actions";

jest.mock("@/lib/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    product: { findMany: jest.fn() },
    customer: { findMany: jest.fn() },
    location: { findMany: jest.fn() },
    basePrice: { findMany: jest.fn() },
    sellerProfile: { findUnique: jest.fn() },
    quantityDiscount: { findMany: jest.fn() },
    order: { findMany: jest.fn() },
    delivery: { findMany: jest.fn() },
  },
}));

const mockedAuth = jest.mocked(auth);
const mockedPrisma = jest.mocked(prisma);

describe("snapshots offline", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedPrisma.product.findMany.mockResolvedValue([] as never);
    mockedPrisma.customer.findMany.mockResolvedValue([] as never);
    mockedPrisma.location.findMany.mockResolvedValue([] as never);
    mockedPrisma.basePrice.findMany.mockResolvedValue([] as never);
    mockedPrisma.sellerProfile.findUnique.mockResolvedValue(null as never);
    mockedPrisma.quantityDiscount.findMany.mockResolvedValue([] as never);
    mockedPrisma.order.findMany.mockResolvedValue([] as never);
    mockedPrisma.delivery.findMany.mockResolvedValue([] as never);
  });

  it("fornece preços e localidades ao vendedor com perfil ativo", async () => {
    mockedAuth.mockResolvedValue({
      user: { id: "seller-1", role: "VENDEDOR" },
    } as never);
    mockedPrisma.product.findMany.mockResolvedValue([
      {
        id: "product-1",
        name: "Produto 1",
        sku: 1,
        active: true,
        categoryId: "category-1",
        unit: "UN",
        purchaseUnit: "CAIXA",
        unitsPerPurchaseUnit: 12,
        category: { name: "Categoria 1" },
      },
    ] as never);
    mockedPrisma.customer.findMany.mockResolvedValue([
      { id: "customer-1", name: "Cliente 1", locationId: "location-1" },
    ] as never);
    mockedPrisma.location.findMany.mockResolvedValue([
      { id: "location-1", name: "Centro", city: "São Paulo", state: "SP" },
    ] as never);
    mockedPrisma.basePrice.findMany.mockResolvedValue([
      { productId: "product-1", locationId: "location-1", price: 100 },
    ] as never);
    mockedPrisma.sellerProfile.findUnique.mockResolvedValue({
      active: true,
      defaultMarginPercent: 20,
      minMarginPercent: 10,
      maxMarginPercent: 30,
      allowOrderMarginChange: true,
    } as never);
    mockedPrisma.quantityDiscount.findMany.mockResolvedValue([
      {
        categoryId: null,
        productId: "product-1",
        baseUnit: "UN",
        unit: "UN",
        minQuantity: 10,
        maxQuantity: null,
        discountPercent: 5,
      },
    ] as never);

    const result = await getOfflineSnapshots();

    expect(result).toMatchObject({ success: true, userId: "seller-1", role: "VENDEDOR" });
    if (!result.success) throw new Error("Snapshot offline não carregado.");
    expect(result.snapshots).toContainEqual({
      route: "/precos",
      data: expect.objectContaining({
        customers: [{ id: "customer-1", name: "Cliente 1", locationId: "location-1" }],
        products: [
          expect.objectContaining({
            id: "product-1",
            purchaseUnit: "CAIXA",
            unitsPerPurchaseUnit: 12,
          }),
        ],
        locations: [{ id: "location-1", name: "Centro", city: "São Paulo", state: "SP" }],
        basePrices: [{ productId: "product-1", locationId: "location-1", price: 100 }],
        quantityDiscounts: [expect.objectContaining({ productId: "product-1", discountPercent: 5 })],
        sellerProfile: expect.objectContaining({ defaultMarginPercent: 20 }),
      }),
    });
  });

  it("não fornece snapshots de pedidos ou preços ao entregador", async () => {
    mockedAuth.mockResolvedValue({
      user: { id: "courier-1", role: "ENTREGADOR" },
    } as never);

    const result = await getOfflineSnapshots();

    expect(result).toMatchObject({ success: true, role: "ENTREGADOR" });
    if (!result.success) throw new Error("Snapshot offline não carregado.");
    expect(result.snapshots.map((snapshot) => snapshot.route)).toEqual(["/entregas/minhas"]);
    expect(mockedPrisma.location.findMany).not.toHaveBeenCalled();
    expect(mockedPrisma.basePrice.findMany).not.toHaveBeenCalled();
  });
});
