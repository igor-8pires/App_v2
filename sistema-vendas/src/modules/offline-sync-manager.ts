import { db, OfflineDraftOrder } from './dexie-db'
import { syncOfflineOrderAction } from './orders/actions'

// --- SALVAR RASCUNHO DE PEDIDO OFFLINE ---
export async function saveOfflineDraftOrder(
  orderData: Omit<OfflineDraftOrder, 'localId' | 'syncStatus' | 'createdAt'>
): Promise<number> {
  const newOrder: OfflineDraftOrder = {
    ...orderData,
    syncStatus: 'PENDING_SYNC',
    createdAt: new Date().toISOString(),
    syncError: null,
  }

  const localId = await db.draftOrders.add(newOrder)
  return localId as number
}

// --- SINCRONIZAR FILA DE PEDIDOS PENDENTES ---
export async function syncPendingOrders(): Promise<{
  total: number
  synced: number
  failed: number
}> {
  const pendingOrders = await db.draftOrders
    .where('syncStatus')
    .equals('PENDING_SYNC')
    .toArray()

  if (pendingOrders.length === 0) {
    return { total: 0, synced: 0, failed: 0 }
  }

  let syncedCount = 0
  let failedCount = 0

  for (const draft of pendingOrders) {
    if (!draft.localId) continue

    try {
      // 1. Marca visualmente como em sincronização
      await db.draftOrders.update(draft.localId, { syncStatus: 'SYNCING' })

      // 2. Chama a Server Action do Next.js
      const syncPayload = {
        ...draft,
        localId: String(draft.localId),
      } as unknown as Parameters<typeof syncOfflineOrderAction>[0]
      const result = await syncOfflineOrderAction(syncPayload)

      if (result.success && result.orderId) {
        // 3. Sucesso: atualiza para SYNCED com o ID definitivo do banco
        await db.draftOrders.update(draft.localId, {
          syncStatus: 'SYNCED',
          serverId: result.orderId,
          syncError: null,
        })
        syncedCount++
      } else {
        // 4. Erro de validação de regra comercial ou estoque no servidor
        await db.draftOrders.update(draft.localId, {
          syncStatus: 'SYNC_ERROR',
          syncError: result.error || 'Erro de validação no servidor.',
        })
        failedCount++
      }
    } catch {
      // 5. Erro de rede ou desconexão no meio do envio
      await db.draftOrders.update(draft.localId, {
        syncStatus: 'PENDING_SYNC',
        syncError: 'Falha de conexão com o servidor. Nova tentativa agendada.',
      })
      failedCount++
    }
  }

  return {
    total: pendingOrders.length,
    synced: syncedCount,
    failed: failedCount,
  }
}

// --- OUVINTE AUTOMÁTICO DE RECONEXÃO ---
export function initAutoSync(onSyncComplete?: (result: { total: number; synced: number; failed: number }) => void) {
  if (typeof window === 'undefined') return

  const handleOnline = async () => {
    const result = await syncPendingOrders()
    if (onSyncComplete) {
      onSyncComplete(result)
    }
  }

  window.addEventListener('online', handleOnline)

  return () => {
    window.removeEventListener('online', handleOnline)
  }
}
