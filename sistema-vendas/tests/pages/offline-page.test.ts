import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, screen, waitFor } from "@testing-library/react";

const offlinePageScript = readFileSync(
  join(process.cwd(), "public/offline-page.js"),
  "utf8",
);

const user = { userId: "seller-1", role: "VENDEDOR" };
const orderSnapshot = {
  id: "seller-1:/pedidos/novo",
  userId: user.userId,
  role: user.role,
  route: "/pedidos/novo",
  savedAt: "2026-10-05T12:00:00.000Z",
  data: {
    customers: [{ id: "customer-1", name: "Cliente 1", locationId: "location-1" }],
    products: [
      {
        id: "product-1",
        name: "Produto 1",
        sku: 1,
        categoryId: "category-1",
        active: true,
        unit: "UN",
        purchaseUnit: null,
        unitsPerPurchaseUnit: null,
      },
    ],
    locations: [
      { id: "location-1", name: "Centro", city: "São Paulo", state: "SP" },
    ],
    basePrices: [{ productId: "product-1", locationId: "location-1", price: 100 }],
    quantityDiscounts: [
      {
        productId: "product-1",
        categoryId: null,
        baseUnit: "UN",
        unit: "UN",
        minQuantity: 10,
        maxQuantity: null,
        discountPercent: 5,
      },
    ],
    sellerProfile: {
      defaultMarginPercent: 20,
      minMarginPercent: 10,
      maxMarginPercent: 30,
      allowOrderMarginChange: true,
    },
  },
};

function saveSnapshot(route: string, data = orderSnapshot.data) {
  const key = "sistema-vendas:offline:offlinePageSnapshots";
  const snapshots = JSON.parse(window.localStorage.getItem(key) || "[]");
  snapshots.push({
    ...orderSnapshot,
    id: `${user.userId}:${route}`,
    route,
    data,
  });
  window.localStorage.setItem(key, JSON.stringify(snapshots));
}

function readDraftOrders() {
  return JSON.parse(
    window.localStorage.getItem("sistema-vendas:offline:draftOrders") || "[]",
  ) as Array<Record<string, unknown>>;
}

function launchOfflinePage(route: string) {
  document.body.innerHTML = '<main id="offline-content"></main>';
  window.history.replaceState({}, "", route);
  window.localStorage.setItem("sistema-vendas-offline-user", JSON.stringify(user));
  window.Function(offlinePageScript)();
}

beforeEach(() => {
  window.localStorage.clear();
  document.body.replaceChildren();
});

describe("página offline", () => {
  it("exibe o preço-base e calcula o preço final com margem e desconto", async () => {
    saveSnapshot("/precos");
    launchOfflinePage("/precos");

    expect(await screen.findByText("Preços salvos")).toBeInTheDocument();
    expect(screen.getByText("Centro (São Paulo/SP)")).toBeInTheDocument();
    expect(screen.getByText(/100,00/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });
    fireEvent.input(screen.getByLabelText("Quantidade"), {
      target: { value: "10" },
    });

    await waitFor(() => {
      expect(screen.getByText(/Preço estimado:/)).toHaveTextContent(/114,00/);
      expect(screen.getByText(/Preço estimado:/)).toHaveTextContent(/1\.140,00/);
      expect(screen.getByText(/Preço estimado:/)).toHaveTextContent(/5%/);
    });
  });

  it("salva um pedido offline como rascunho pendente de sincronização", async () => {
    saveSnapshot("/pedidos/novo");
    launchOfflinePage("/pedidos/novo");

    await screen.findByRole("heading", { name: "Novo pedido offline" });
    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));

    const saveButton = screen.getByRole("button", {
      name: "Salvar rascunho neste dispositivo",
    });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);

    await screen.findByRole("dialog", {
      name: "Informar data e horário de entrega?",
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar sem data" }),
    );

    await screen.findByText(/Rascunho salvo/);
    await waitFor(() => {
      const drafts = readDraftOrders();
      expect(drafts).toHaveLength(1);
      expect(drafts[0]).toMatchObject({
        sellerId: user.userId,
        customerId: "customer-1",
        syncStatus: "PENDING_SYNC",
        total: 120,
      });
    });
  });

  it("salva deliveryDate no rascunho offline pelo prompt ou pelo campo do formulario", async () => {
    saveSnapshot("/pedidos/novo");
    launchOfflinePage("/pedidos/novo");

    await screen.findByRole("heading", { name: "Novo pedido offline" });
    fireEvent.change(screen.getByLabelText("Cliente"), {
      target: { value: "customer-1" },
    });
    fireEvent.change(screen.getByLabelText("Produto"), {
      target: { value: "product-1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar item" }));

    const saveButton = screen.getByRole("button", {
      name: "Salvar rascunho neste dispositivo",
    });
    await waitFor(() => expect(saveButton).toBeEnabled());
    fireEvent.click(saveButton);

    await screen.findByRole("dialog");
    fireEvent.change(screen.getByLabelText("Data e horário de entrega"), {
      target: { value: "2026-12-10T14:30" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar com data" }),
    );

    await screen.findByText(/Rascunho salvo/);
    await waitFor(() => {
      const drafts = readDraftOrders();
      expect(drafts).toHaveLength(1);
      expect(drafts[0]).toMatchObject({
        customerId: "customer-1",
        deliveryDate: "2026-12-10T14:30",
      });
    });
  });

  it("exibe a data e horario de entrega nas entregas ativas offline", async () => {
    window.localStorage.setItem(
      "sistema-vendas:offline:offlinePageSnapshots",
      JSON.stringify([
        {
          id: "courier-1:/entregas/minhas",
          userId: "courier-1",
          role: "ENTREGADOR",
          route: "/entregas/minhas",
          savedAt: "2026-12-01T12:00:00.000Z",
          data: [
            {
              id: "delivery-1",
              orderId: "order-1",
              status: "ASSIGNED",
              customerName: "Mercado Central",
              address: "Rua A, 100",
              phone: null,
              notes: null,
              deliveryDate: "2026-12-10T17:30:00.000Z",
              total: 120,
              items: [],
            },
          ],
        },
      ]),
    );
    document.body.innerHTML = '<main id="offline-content"></main>';
    window.history.replaceState({}, "", "/entregas/minhas");
    window.localStorage.setItem(
      "sistema-vendas-offline-user",
      JSON.stringify({ userId: "courier-1", role: "ENTREGADOR" }),
    );
    window.Function(offlinePageScript)();

    expect(
      await screen.findByText(/Entrega prevista: 10\/12\/2026.*14:30/),
    ).toBeInTheDocument();
  });
});
