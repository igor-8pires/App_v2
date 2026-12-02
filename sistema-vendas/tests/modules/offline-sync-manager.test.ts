import { waitFor } from "@testing-library/react";
import { createOrderAction } from "@/app/pedidos/novo/actions";
import { getOfflineUser } from "@/components/offline-session";
import { db } from "@/modules/local-storage-db";
import {
  countPendingOrdersForOfflineUser,
  saveOfflineDraftOrder,
  syncPendingOrders,
} from "@/modules/offline-sync-manager";

jest.mock("@/app/pedidos/novo/actions", () => ({
  createOrderAction: jest.fn(),
}));
jest.mock("@/components/offline-session", () => ({
  getOfflineUser: jest.fn(),
}));

const mockedCreateOrderAction = jest.mocked(createOrderAction);
const mockedGetOfflineUser = jest.mocked(getOfflineUser);

const draftInput = {
  customerId: "customer-1",
  sellerId: "seller-1",
  notes: "Deixar na recepção",
  total: 120,
  items: [
    {
      productId: "product-1",
      productName: "Produto 1",
      quantity: 1,
      enteredUnit: "UN",
      finalUnitPrice: 120,
    },
  ],
};

beforeEach(async () => {
  await db.delete();
  await db.open();
  jest.clearAllMocks();
  mockedGetOfflineUser.mockReturnValue({ userId: "seller-1", role: "VENDEDOR" });
  mockedCreateOrderAction.mockResolvedValue({ success: true, orderId: "order-1" });
});

afterEach(async () => {
  await db.delete();
});

describe("gerenciador central de sincronização offline", () => {
  it("salva o rascunho e o sincroniza com uma chave idempotente", async () => {
    const localId = await saveOfflineDraftOrder(draftInput);
    const savedDraft = await db.draftOrders.get(localId);

    expect(savedDraft?.syncId).toBeTruthy();
    expect(await syncPendingOrders()).toMatchObject({ total: 1, synced: 1, failed: 0 });
    expect(mockedCreateOrderAction).toHaveBeenCalledWith({
      customerId: "customer-1",
      offlineSyncId: savedDraft?.syncId,
      notes: "Deixar na recepção",
      items: [
        {
          productId: "product-1",
          quantity: 1,
          enteredUnit: "UN",
          finalUnitPrice: 120,
        },
      ],
    });
    expect(await db.draftOrders.get(localId)).toMatchObject({
      syncStatus: "SYNCED",
      serverId: "order-1",
    });
  });

  it("não sincroniza rascunhos de outra conta", async () => {
    await saveOfflineDraftOrder({ ...draftInput, sellerId: "seller-2" });

    expect(await syncPendingOrders()).toMatchObject({ total: 0, synced: 0, failed: 0 });
    expect(mockedCreateOrderAction).not.toHaveBeenCalled();
    expect(await countPendingOrdersForOfflineUser()).toBe(0);
  });

  it("recupera um estado SYNCING antigo com a mesma chave", async () => {
    const localId = await db.draftOrders.add({
      ...draftInput,
      syncId: "stable-sync-id",
      syncStartedAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      syncStatus: "SYNCING",
      syncError: null,
    });

    await syncPendingOrders();

    expect(mockedCreateOrderAction).toHaveBeenCalledWith(
      expect.objectContaining({ offlineSyncId: "stable-sync-id" }),
    );
    expect(await db.draftOrders.get(localId)).toMatchObject({ syncStatus: "SYNCED" });
  });

  it("compartilha uma execução concorrente em vez de enviar o mesmo rascunho duas vezes", async () => {
    await saveOfflineDraftOrder(draftInput);
    let resolveAction!: (result: { success: true; orderId: string }) => void;
    mockedCreateOrderAction.mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );

    const firstSync = syncPendingOrders();
    const secondSync = syncPendingOrders();
    await waitFor(() => expect(mockedCreateOrderAction).toHaveBeenCalledTimes(1));
    resolveAction({ success: true, orderId: "order-1" });

    await Promise.all([firstSync, secondSync]);
    expect(mockedCreateOrderAction).toHaveBeenCalledTimes(1);
  });

  it("envia deliveryDate quando o rascunho offline possui previsao de entrega", async () => {
    const localId = await saveOfflineDraftOrder({
      ...draftInput,
      deliveryDate: "2026-12-10T14:30",
    });
    const savedDraft = await db.draftOrders.get(localId);

    await syncPendingOrders();

    expect(mockedCreateOrderAction).toHaveBeenCalledWith({
      customerId: "customer-1",
      offlineSyncId: savedDraft?.syncId,
      notes: "Deixar na recepção",
      deliveryDate: "2026-12-10T14:30",
      items: [
        {
          productId: "product-1",
          quantity: 1,
          enteredUnit: "UN",
          finalUnitPrice: 120,
        },
      ],
    });
  });
});
