import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { saveQuantityDiscount, updateSellerProfile } from "@/modules/pricing/actions";
import MargensEPrecosPage from "@/app/precos/margins-page";

jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));
jest.mock("@/modules/pricing/actions", () => ({
  saveQuantityDiscount: jest.fn(),
  updateSellerProfile: jest.fn(),
}));
jest.mock("@/lib/prisma", () => ({ prisma: {} }));

const mockedUseRouter = jest.mocked(useRouter);
const mockedSaveQuantityDiscount = jest.mocked(saveQuantityDiscount);
const mockedUpdateSellerProfile = jest.mocked(updateSellerProfile);

const pageProps = {
  locations: [],
  products: [
    {
      id: "product-1",
      name: "Arroz",
      sku: 1,
      costPrice: 5,
      categoryId: "category-1",
      categoryName: "Alimentos",
      unit: "UN",
      purchaseUnit: "CAIXA",
      unitsPerPurchaseUnit: 10,
    },
  ],
  basePrices: [],
  sellers: [
    {
      sellerId: "seller-1",
      sellerName: "Vendedor 1",
      sellerEmail: "seller@example.com",
      defaultMarginPercent: 15,
      minMarginPercent: 5,
      maxMarginPercent: 30,
      allowOrderMarginChange: true,
    },
  ],
  quantityDiscounts: [],
};

describe("faixas de desconto em precos", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseRouter.mockReturnValue({ refresh: jest.fn(), push: jest.fn() } as never);
    mockedSaveQuantityDiscount.mockResolvedValue({
      success: true,
      data: {
        id: "discount-1",
        sellerId: "seller-1",
        categoryId: null,
        productId: null,
        baseUnit: null,
        unit: null,
        minQuantity: 1,
        maxQuantity: null,
        discountPercent: 5,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    mockedUpdateSellerProfile.mockResolvedValue({
      success: true,
      data: {
        id: "profile-1",
        sellerId: "seller-1",
        defaultMarginPercent: 15,
        minMarginPercent: 5,
        maxMarginPercent: 30,
        allowOrderMarginChange: true,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  });

  it("salva uma faixa de categoria na unidade de compra selecionada", async () => {
    render(<MargensEPrecosPage {...pageProps} />);

    fireEvent.click(screen.getByRole("button", { name: "Descontos por Volume" }));
    fireEvent.change(screen.getByLabelText("Vendedor"), {
      target: { value: "seller-1" },
    });
    fireEvent.change(screen.getByLabelText("Aplicar a"), {
      target: { value: "CATEGORY" },
    });
    fireEvent.change(screen.getByLabelText("Categoria"), {
      target: { value: "category-1" },
    });
    fireEvent.change(screen.getByLabelText("Unidade-base dos produtos"), {
      target: { value: "UN" },
    });
    fireEvent.change(screen.getByLabelText("Unidade da faixa"), {
      target: { value: "CAIXA" },
    });
    fireEvent.change(screen.getByLabelText("Quantidade mínima (CAIXA)"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar faixa" }));

    await waitFor(() =>
      expect(mockedSaveQuantityDiscount).toHaveBeenCalledWith(
        expect.objectContaining({
          sellerId: "seller-1",
          categoryId: "category-1",
          productId: null,
          baseUnit: "UN",
          unit: "CAIXA",
          minQuantity: 3,
        }),
      ),
    );
  });
});