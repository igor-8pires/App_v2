'use client'

import React, { useState, useEffect } from 'react'
import { syncPendingOrders, registerAutoSyncListener } from '@/lib/offline-sync'
import { db } from '@/lib/dexie-db'

export function SyncStatusBar() {
  const [isOnline, setIsOnline] = useState<boolean>(true)
  const [pendingCount, setPendingCount] = useState<number>(0)
  const [isSyncing, setIsSyncing] = useState<boolean>(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)

  useEffect(() => {
    setIsOnline(navigator.onLine)

    const updateOnlineStatus = () => {
      const online = navigator.onLine
      setIsOnline(online)
      if (online) {
        handleManualSync()
      }
    }

    window.addEventListener('online', updateOnlineStatus)
    window.addEventListener('offline', updateOnlineStatus)

    const checkPendingOrders = async () => {
      try {
        const count = await db.draftOrders.where('syncStatus').equals('PENDING_SYNC').count()
        setPendingCount(count)
      } catch (err) {
        console.error('Erro ao verificar rascunhos pendentes:', err)
      }
    }

    checkPendingOrders()
    const interval = setInterval(checkPendingOrders, 3000)

    const unregisterSync = registerAutoSyncListener(() => {
      checkPendingOrders()
    })

    return () => {
      window.removeEventListener('online', updateOnlineStatus)
      window.removeEventListener('offline', updateOnlineStatus)
      clearInterval(interval)
      if (unregisterSync) unregisterSync()
    }
  }, [])

  const handleManualSync = async () => {
    if (!navigator.onLine || isSyncing) return
    setIsSyncing(true)
    setSyncMessage('Sincronizando rascunhos com o servidor...')

    try {
      const results = await syncPendingOrders()
      const successCount = results.filter((r) => r.success).length
      const errorCount = results.filter((r) => !r.success).length

      if (results.length > 0) {
        setSyncMessage(`Sincronização concluída: ${successCount} salvos, ${errorCount} com erro.`)
      } else {
        setSyncMessage('Nenhum pedido pendente de sincronização.')
      }

      setTimeout(() => setSyncMessage(null), 4000)
    } catch (error) {
      setSyncMessage('Erro durante a sincronização.')
    } finally {
      setIsSyncing(false)
      const count = await db.draftOrders.where('syncStatus').equals('PENDING_SYNC').count()
      setPendingCount(count)
    }
  }

  if (isOnline && pendingCount === 0 && !syncMessage) {
    return null
  }

  return (
    <div
      className={`w-full px-4 py-2 text-xs font-medium transition-colors flex items-center justify-between shadow-sm ${
        !isOnline
          ? 'bg-amber-500 text-white'
          : pendingCount > 0
          ? 'bg-blue-600 text-white'
          : 'bg-green-600 text-white'
      }`}
    >
      <div className="flex items-center space-x-2">
        <span className="relative flex h-2 w-2">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              !isOnline ? 'bg-amber-200' : 'bg-blue-200'
            }`}
          ></span>
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              !isOnline ? 'bg-amber-100' : 'bg-white'
            }`}
          ></span>
        </span>
        <span>
          {!isOnline
            ? 'Modo Offline: Operando com cache local. Os pedidos serão salvos no dispositivo.'
            : syncMessage || `${pendingCount} pedido(s) rascunho pendente(s) de sincronização.`}
        </span>
      </div>

      {isOnline && pendingCount > 0 && (
        <button
          onClick={handleManualSync}
          disabled={isSyncing}
          className="px-3 py-1 bg-white text-blue-700 hover:bg-blue-50 font-semibold rounded text-xs transition-colors shadow-sm disabled:opacity-50"
        >
          {isSyncing ? 'Sincronizando...' : 'Sincronizar Agora'}
        </button>
      )}
    </div>
  )
}
