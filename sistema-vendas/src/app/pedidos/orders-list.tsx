'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { db, type OfflineDraftOrder } from '@/modules/local-storage-db'

interface ServerOrder {
  id: string
  customerName: string
  sellerName: string
  status: string
  total: number
  createdAt: string
}

interface OrdersListProps {
  orders: ServerOrder[]
  isAdmin: boolean
  userId: string
}

const serverStatusLabels: Record<string, string> = {
  DRAFT: 'Rascunho',
  CONFIRMED: 'Confirmado',
  SEPARATING: 'Separando',
  READY_FOR_DELIVERY: 'Pronto p/ entrega',
  OUT_FOR_DELIVERY: 'Em entrega',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelado',
}

const serverStatusColors: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  CONFIRMED: 'bg-blue-100 text-blue-700',
  SEPARATING: 'bg-amber-100 text-amber-700',
  READY_FOR_DELIVERY: 'bg-amber-100 text-amber-700',
  OUT_FOR_DELIVERY: 'bg-purple-100 text-purple-700',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-red-100 text-red-700',
}

const syncStatusLabels: Record<OfflineDraftOrder['syncStatus'], string> = {
  PENDING_SYNC: 'Aguardando sincronização',
  SYNCING: 'Sincronizando',
  SYNCED: 'Sincronizado',
  SYNC_ERROR: 'Erro na sincronização',
}

const syncStatusColors: Record<OfflineDraftOrder['syncStatus'], string> = {
  PENDING_SYNC: 'bg-amber-100 text-amber-800',
  SYNCING: 'bg-blue-100 text-blue-800',
  SYNCED: 'bg-green-100 text-green-800',
  SYNC_ERROR: 'bg-red-100 text-red-800',
}

export function OrdersList({ orders, isAdmin, userId }: OrdersListProps) {
  const [activeTab, setActiveTab] = useState<'server' | 'offline'>('server')
  const [drafts, setDrafts] = useState<OfflineDraftOrder[]>([])

  useEffect(() => {
    let mounted = true

    const refreshDrafts = async () => {
      const localDrafts = await db.draftOrders
        .where('sellerId')
        .equals(userId)
        .toArray()

      if (mounted) {
        setDrafts(
          localDrafts
            .filter((draft) => draft.syncStatus !== 'SYNCED')
            .sort((first, second) => second.createdAt.localeCompare(first.createdAt)),
        )
      }
    }

    void refreshDrafts()
    const interval = window.setInterval(() => void refreshDrafts(), 3000)

    return () => {
      mounted = false
      window.clearInterval(interval)
    }
  }, [userId])

  return (
    <>
      <div className="mt-6 flex gap-6 border-b" role="tablist" aria-label="Listas de pedidos">
        <button
          id="server-orders-tab"
          type="button"
          role="tab"
          aria-selected={activeTab === 'server'}
          aria-controls="server-orders-panel"
          onClick={() => setActiveTab('server')}
          className={`border-b-2 px-1 pb-3 text-sm font-medium ${
            activeTab === 'server'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Pedidos
        </button>
        <button
          id="offline-orders-tab"
          type="button"
          role="tab"
          aria-selected={activeTab === 'offline'}
          aria-controls="offline-orders-panel"
          onClick={() => setActiveTab('offline')}
          className={`border-b-2 px-1 pb-3 text-sm font-medium ${
            activeTab === 'offline'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Pedidos não sincronizados
          <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
            {drafts.length}
          </span>
        </button>
      </div>

      {activeTab === 'server' ? (
        <div id="server-orders-panel" className="mt-4 overflow-x-auto rounded-lg border bg-white" role="tabpanel" aria-labelledby="server-orders-tab">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Pedido</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                {isAdmin && <th className="px-4 py-3 font-medium">Vendedor</th>}
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Criado em</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="px-4 py-8 text-center text-gray-400">
                    Nenhum pedido encontrado.
                  </td>
                </tr>
              )}
              {orders.map((order) => (
                <tr key={order.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link href={`/pedidos/${order.id}`} className="font-medium text-blue-700 hover:underline">
                      #{order.id.slice(-6).toUpperCase()}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{order.customerName}</td>
                  {isAdmin && <td className="px-4 py-3">{order.sellerName}</td>}
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${serverStatusColors[order.status] || 'bg-gray-100 text-gray-700'}`}>
                      {serverStatusLabels[order.status] || order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {order.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(order.createdAt).toLocaleDateString('pt-BR')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div id="offline-orders-panel" className="mt-4 overflow-x-auto rounded-lg border bg-white" role="tabpanel" aria-labelledby="offline-orders-tab">
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-gray-500">
              <tr>
                <th className="px-4 py-3 font-medium">Pedido local</th>
                <th className="px-4 py-3 font-medium">Cliente</th>
                <th className="px-4 py-3 font-medium">Status da sincronização</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Criado em</th>
                <th className="px-4 py-3 font-medium">Detalhe</th>
              </tr>
            </thead>
            <tbody>
              {drafts.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    Nenhum pedido não sincronizado.
                  </td>
                </tr>
              )}
              {drafts.map((draft) => (
                <tr key={draft.localId} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium">#{draft.localId ?? '—'}</td>
                  <td className="px-4 py-3">{draft.customerId}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${syncStatusColors[draft.syncStatus]}`}>
                      {syncStatusLabels[draft.syncStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {draft.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {new Date(draft.createdAt).toLocaleDateString('pt-BR')}
                  </td>
                  <td className="px-4 py-3 text-red-700">{draft.syncError || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}