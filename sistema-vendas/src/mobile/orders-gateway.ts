// src/mobile/orders-gateway.ts
//
// Camada que decide entre:
// - Capacitor nativo: lê/grava diretamente no SQLite local (local.db) via
//   @capawesome/capacitor-libsql + fila offline em tabela SQLite.
// - Web/Next.js: mantém as Server Actions e o offline-sync-manager originais.

import {
  calculateItemPriceAction,
  calculateOrderItemsPriceAction,
  createOrderAction,
} from "@/app/pedidos/novo/actions";
import { PricingError } from "@/lib/pricing-core";
import {
  createOfflineSyncId,
  saveOfflineDraftOrder,
} from "@/modules/offline-sync-manager";
import { isCapacitorNativeRuntime, localDb } from "./local-db";
import {
  enqueueOfflineOrder,
  generateSyncId,
  type OfflineOrderItemPayload,
} from "./offline-orders-queue";
import {
  calculateOrderItemsFromLocalDb,
  calculateSingleItemFromLocalDb,
  createOrderInLocalDb,
} from "./orders-repository";

type OrderItemPriceInput = {
  productId: string;
  quantity: number;
  enteredUnit?: string;
  marginPercent?: number;
  finalUnitPrice?: number;
};

export function createOrderSyncId() {
  return isCapacitorNativeRuntime() ? generateSyncId() : createOfflineSyncId();
}

export async function calculateItemPriceGateway(
  sellerId: string,
  input: {
    customerId: string;
    productId: string;
    quantity: number;
    enteredUnit?: string;
    marginPercent?: number;
    finalUnitPrice?: number;
    discountItems?: Array<Pick<OrderItemPriceInput, "productId" | "quantity" | "enteredUnit">>;
  },
) {
  if (!isCapacitorNativeRuntime()) {
    return calculateItemPriceAction(input);
  }

  try {
    const data = await calculateSingleItemFromLocalDb(localDb, sellerId, input);
    return { data };
  } catch (error) {
    if (error instanceof PricingError) return { error: error.message };
    return { error: "Erro ao calcular preço no banco local." };
  }
}

export async function calculateOrderItemsPriceGateway(
  sellerId: string,
  input: { customerId: string; items: OrderItemPriceInput[] },
) {
  if (!isCapacitorNativeRuntime()) {
    return calculateOrderItemsPriceAction(input);
  }

  try {
    const data = await calculateOrderItemsFromLocalDb(
      localDb,
      sellerId,
      input.customerId,
      input.items,
    );
    return { data };
  } catch (error) {
    if (error instanceof PricingError) return { error: error.message };
    return { error: "Erro ao recalcular os itens no banco local." };
  }
}

export async function saveOfflineOrderGateway(input: {
  customerId: string;
  sellerId: string;
  syncId?: string;
  notes?: string;
  deliveryDate?: string;
  total: number;
  items: Array<OfflineOrderItemPayload & { finalUnitPrice: number }>;
}) {
  if (!isCapacitorNativeRuntime()) {
    return saveOfflineDraftOrder(input);
  }

  const saved = await enqueueOfflineOrder(localDb, input);
  return saved.localId;
}

export async function createOrderGateway(
  sellerId: string,
  input: {
    customerId: string;
    offlineSyncId?: string;
    notes?: string;
    deliveryDate?: string | null;
    items: OrderItemPriceInput[];
  },
) {
  if (!isCapacitorNativeRuntime()) {
    return createOrderAction(input);
  }

  const result = await createOrderInLocalDb(localDb, sellerId, input);
  if (result.success) {
    await localDb.syncWithTurso().catch(() => undefined);
  }
  return result;
}
