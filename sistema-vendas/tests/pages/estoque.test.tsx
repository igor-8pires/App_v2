import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import GestaoEstoquePage from "@/app/estoque/page";
import { createStockMovement, getInventoryPageData } from "@/modules/inventory/actions";

jest.mock("@/modules/inventory/actions", () => ({
  createStockMovement: jest.fn(),
  getInventoryPageData: jest.fn(),
}));

const mockedCreateStockMovement = jest.mocked(createStockMovement);
const mockedGetInventoryPageData = jest.mocked(getInventoryPageData);

describe("movimentacao de estoque", () => {
  beforeEach(() => {
    mockedCreateStockMovement.mockResolvedValue({ success: false, error: "teste" });
    mockedGetInventoryPageData.mockReturnValue(new Promise(() => {}));
  });

  it("envia a unidade de compra selecionada na movimentacao", async () => {
    render(
      <GestaoEstoquePage
        initialSummary={[
          {
            id: "product-1",
            productId: "product-1",
            productName: "Arroz",
            sku: 1,
            categoryName: "Alimentos",
            costPrice: 5,
            currentStock: 20,
            status: "IN_STOCK",
            totalStockValue: 100,
            unit: "UN",
            purchaseUnit: "CAIXA",
            unitsPerPurchaseUnit: 10,
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Nova Movimentação" }));
    const [productSelect] = screen.getAllByRole("combobox");
    fireEvent.change(productSelect, {
      target: { value: "product-1" },
    });
    fireEvent.change(screen.getByLabelText("Unidade da quantidade"), {
      target: { value: "CAIXA" },
    });
    fireEvent.change(screen.getByPlaceholderText("Ex: 50"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Recebimento de NF/), {
      target: { value: "Recebimento de compra" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar Movimentação" }));

    await waitFor(() =>
      expect(mockedCreateStockMovement).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: "product-1",
          enteredUnit: "CAIXA",
          enteredQuantity: 2,
        }),
      ),
    );
  });
});