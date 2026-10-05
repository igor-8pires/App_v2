import { db, OfflineOrderItem } from '@/modules/dexie-db'
import { createOrderAction } from '@/app/pedidos/novo/actions'
import { getOfflineUser } from '@/components/offline-session'

export interface SyncProgress {
  total: number
  synced: number
  failed: number
  inProgress: boolean
}

// Executa a sincronização de todos os rascunhos pendentes no IndexedDB
export async function syncPendingOrders(
  onProgress?: (progress: SyncProgress) => void
): Promise<SyncProgress> {
  const offlineUser = getOfflineUser()
  const pending = offlineUser
    ? await db.draftOrders
        .where('syncStatus')
        .equals('PENDING_SYNC')
        .filter((draft) => draft.sellerId === offlineUser.userId)
        .toArray()
    : []

  const progress: SyncProgress = {
    total: pending.length,
    synced: 0,
    failed: 0,
    inProgress: true,
  }

  if (onProgress) onProgress(progress)

  if (pending.length === 0) {
    progress.inProgress = false
    if (onProgress) onProgress(progress)
    return progress
  }

  for (const draft of pending) {
    try {
      // Atualiza status local para SYNCING
      await db.draftOrders.update(draft.localId, { syncStatus: 'SYNCING' })

      // Chama a Server Action no Next.js
      const res = await createOrderAction({
        customerId: draft.customerId,
        notes: draft.notes,
        items: draft.items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          enteredUnit: i.enteredUnit,
          finalUnitPrice: i.finalUnitPrice,
        })),
      })

      if (res.success && res.orderId) {
        await db.draftOrders.update(draft.localId, {
          syncStatus: 'SYNCED',
          serverId: res.orderId,
          syncError: undefined,
        })
        progress.synced += 1
      } else {
        await db.draftOrders.update(draft.localId, {
          syncStatus: 'SYNC_ERROR',
          syncError: res.error || 'Erro desconhecido na validação do servidor.',
        })
        progress.failed += 1
      }
    } catch {
      await db.draftOrders.update(draft.localId!, {
        syncStatus: 'PENDING_SYNC',
        syncError: 'Falha de conexão com o servidor.',
      })
      progress.failed += 1
    }

    if (onProgress) onProgress({ ...progress })
  }

  progress.inProgress = false
  if (onProgress) onProgress(progress)

  return progress
}

export async function countPendingOrdersForOfflineUser(): Promise<number> {
  const offlineUser = getOfflineUser()
  if (!offlineUser) return 0

  return db.draftOrders
    .where('syncStatus')
    .equals('PENDING_SYNC')
    .filter((draft) => draft.sellerId === offlineUser.userId)
    .count()
}

export async function saveOfflineDraftOrder(order: {
  customerId: string
  sellerId?: string
  notes?: string
  total: number
  items: OfflineOrderItem[]
}): Promise<number> {
  return db.draftOrders.add({
    ...order,
    createdAt: new Date().toISOString(),
    syncStatus: 'PENDING_SYNC',
    syncError: null,
  })
}

// Registra ouvintes para disparar a sincronização quando a internet voltar
export function registerAutoSyncListener(onSyncUpdate?: (progress: SyncProgress) => void) {
  if (typeof window === 'undefined') return

  const handleOnline = () => {
    syncPendingOrders(onSyncUpdate)
  }

  window.addEventListener('online', handleOnline)

  // Dispara imediatamente se já estiver online
  if (navigator.onLine) {
    syncPendingOrders(onSyncUpdate)
  }

  return () => {
    window.removeEventListener('online', handleOnline)
  }
}
