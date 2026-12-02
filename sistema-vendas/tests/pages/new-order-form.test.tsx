import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRouter } from "next/navigation";
import {
  calculateItemPriceAction,
  calculateOrderItemsPriceAction,
  createOrderAction,
} from "@/app/pedidos/novo/actions";
import { NewOrderForm } from "@/app/pedidos/novo/new-order-form";

jest.mock("@/app/pedidos/novo/actions", () => ({
  calculateItemPriceAction: jest.fn(),
  calculateOrderItemsPriceAction: jest.fn(),
  createOrderAction: jest.fn(),
}));
jest.mock("next/navigation", () => ({ useRouter: jest.fn() }));

const mockedCalculateItemPriceAction = jest.mocked(calculateItemPriceAction);
const mockedCalculateOrderItemsPriceAction = jest.mocked(calculateOrderItemsPriceAction);
const mockedCreateOrderAction = jest.mocked(createOrderAction);
const mockedUseRouter = jest.mocked(useRouter);

const formProps = {
  sellerId: "seller-1",
  customers: [{ id: "customer-1", name: "Cliente 1" }],
  products: [{ id: "product-1", name: "Produto 1" }],
  sellerProfile: {
    defaultMarginPercent: 20,
    minMarginPercent: 10,
    maxMarginPercent: 25,
    allowOrderMarginChange: true,
  },
};

describe("formulario de novo pedido", () => {
  const push = jest.fn();
  const refresh = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockedUseRouter.mockReturnValue({ push, refresh } as never);
    window.history.replaceState({}, "", "/pedidos/novo");
  });

  it("volta ao login quando o calculo de preco rejeita a requisicao", async () => {
    mockedCalculateItemPriceAction.mockRejectedValue(
      new Error("An unexpected response was received from the server."),
    );
    mockedCalculateOrderItemsPriceAction.mockRejectedValue(
      new Error("An unexpected response was received from the server."),
    );
    render(<NewOrderForm {...formProps} />);

    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });
    fireEvent.change(screen.getByLabelText("Preço final (unitário)"), {
      target: { value: "120" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/login?callbackUrl=%2Fpedidos%2Fnovo",
      ),
    );
  });

  it("volta ao login quando a action informa que a sessao expirou", async () => {
    mockedCalculateItemPriceAction.mockResolvedValue({
      error: "Não autorizado.",
    });
    mockedCalculateOrderItemsPriceAction.mockResolvedValue({
      error: "Não autorizado.",
    });
    render(<NewOrderForm {...formProps} />);

    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });
    fireEvent.change(screen.getByLabelText("Preço final (unitário)"), {
      target: { value: "120" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(
        "/login?callbackUrl=%2Fpedidos%2Fnovo",
      ),
    );
    expect(mockedCreateOrderAction).not.toHaveBeenCalled();
  });

  it("recalcula o preco usando a unidade selecionada para o produto", async () => {
    render(
      <NewOrderForm
        {...formProps}
        products={[
          {
            id: "product-1",
            name: "Produto 1",
            unit: "UN",
            purchaseUnit: "CAIXA",
            unitsPerPurchaseUnit: 12,
          },
        ]}
      />,
    );

    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });

    await waitFor(() =>
      expect(mockedCalculateItemPriceAction).toHaveBeenLastCalledWith(
        expect.objectContaining({ enteredUnit: "UN" }),
      ),
    );

    fireEvent.change(screen.getByLabelText("Unidade"), {
      target: { value: "CAIXA" },
    });

    await waitFor(() =>
      expect(mockedCalculateItemPriceAction).toHaveBeenLastCalledWith(
        expect.objectContaining({
          productId: "product-1",
          enteredUnit: "CAIXA",
          quantity: 1,
        }),
      ),
    );
  });

  async function addSampleItem() {
    mockedCalculateOrderItemsPriceAction.mockResolvedValue({
      data: [
        {
          productId: "product-1",
          productName: "Produto 1",
          quantity: 1,
          enteredQuantity: 1,
          stockQuantity: 1,
          enteredUnit: "UN",
          defaultMarginPercent: 20,
          minMarginPercent: 10,
          maxMarginPercent: 25,
          allowOrderMarginChange: true,
          marginPercent: 20,
          basePrice: 100,
          discountPercent: 0,
          unitPrice: 120,
          total: 120,
          standardPrice: 120,
          priceWasEdited: false,
          stockOk: true,
          availableStock: 10,
        },
      ],
    });
    mockedCreateOrderAction.mockResolvedValue({
      success: true,
      orderId: "order-1",
    });

    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });
    fireEvent.change(screen.getByLabelText("Preço final (unitário)"), {
      target: { value: "120" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));
    await screen.findByText("Produto 1");
  }

  it("envia deliveryDate diretamente quando preenchida no formulario", async () => {
    render(<NewOrderForm {...formProps} />);
    await addSampleItem();

    fireEvent.change(
      screen.getByLabelText("Data e horário de entrega (opcional)"),
      { target: { value: "2026-12-10T14:30" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(mockedCreateOrderAction).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: "customer-1",
          deliveryDate: "2026-12-10T14:30",
        }),
      ),
    );
  });

  it("exibe prompt ao confirmar sem data e permite preencher e confirmar", async () => {
    render(<NewOrderForm {...formProps} />);
    await addSampleItem();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));

    expect(
      await screen.findByRole("dialog", {
        name: "Informar data e horário de entrega?",
      }),
    ).toBeInTheDocument();
    expect(mockedCreateOrderAction).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Data e horário de entrega"), {
      target: { value: "2026-12-11T09:15" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar com data" }),
    );

    await waitFor(() =>
      expect(mockedCreateOrderAction).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: "customer-1",
          deliveryDate: "2026-12-11T09:15",
        }),
      ),
    );
  });

  it("permite continuar sem data pelo prompt", async () => {
    render(<NewOrderForm {...formProps} />);
    await addSampleItem();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
    await screen.findByRole("dialog");

    fireEvent.click(
      screen.getByRole("button", { name: "Continuar sem data" }),
    );

    await waitFor(() =>
      expect(mockedCreateOrderAction).toHaveBeenCalledWith(
        expect.objectContaining({ customerId: "customer-1" }),
      ),
    );
    expect(mockedCreateOrderAction.mock.calls[0][0]).not.toHaveProperty(
      "deliveryDate",
    );
  });
});
