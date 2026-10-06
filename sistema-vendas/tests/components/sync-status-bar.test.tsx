import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SyncStatusBar } from '@/components/sync-status-bar'
import { useRouter } from 'next/navigation'
import {
  countPendingOrdersForOfflineUser,
  registerAutoSyncListener,
  syncPendingOrders,
} from '@/modules/offline-sync-manager'

jest.mock('@/modules/offline-sync-manager', () => ({
  countPendingOrdersForOfflineUser: jest.fn(),
  registerAutoSyncListener: jest.fn(),
  syncPendingOrders: jest.fn(),
}))
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}))

const mockedCountPending = jest.mocked(countPendingOrdersForOfflineUser)
const mockedRegisterAutoSync = jest.mocked(registerAutoSyncListener)
const mockedSync = jest.mocked(syncPendingOrders)
const mockedUseRouter = jest.mocked(useRouter)
const refresh = jest.fn()

beforeEach(() => {
  refresh.mockClear()
  mockedUseRouter.mockReturnValue({ refresh } as never)
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true })
  mockedCountPending.mockResolvedValue(0)
  mockedRegisterAutoSync.mockReturnValue(undefined)
  mockedSync.mockResolvedValue({ total: 1, synced: 1, failed: 0, inProgress: false })
})

it('permite solicitar sincronização manual mesmo sem pedidos pendentes', async () => {
  render(<SyncStatusBar />)

  const syncButton = await screen.findByRole('button', { name: 'Sincronizar' })
  fireEvent.click(syncButton)

  await waitFor(() => expect(mockedSync).toHaveBeenCalledTimes(1))
  expect(await screen.findByText('Sincronização concluída: 1 salvos, 0 com erro.')).toBeInTheDocument()
  expect(refresh).toHaveBeenCalledTimes(1)
})