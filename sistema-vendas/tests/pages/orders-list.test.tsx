import { fireEvent, render, screen } from '@testing-library/react'
import { OrdersList } from '@/app/pedidos/orders-list'
import { db } from '@/modules/local-storage-db'

beforeEach(async () => {
  await db.delete()
})

afterEach(async () => {
  await db.delete()
})

it('mostra os estados dos pedidos offline do usuário na aba não sincronizados', async () => {
  await db.draftOrders.add({
    customerId: 'customer-1',
    sellerId: 'seller-1',
    total: 120,
    items: [],
    createdAt: '2026-10-12T10:00:00.000Z',
    syncStatus: 'PENDING_SYNC',
  })
  await db.draftOrders.add({
    customerId: 'customer-2',
    sellerId: 'seller-1',
    total: 80,
    items: [],
    createdAt: '2026-10-12T11:00:00.000Z',
    syncStatus: 'SYNC_ERROR',
    syncError: 'Validação recusada pelo servidor.',
  })
  await db.draftOrders.add({
    customerId: 'customer-3',
    sellerId: 'seller-2',
    total: 50,
    items: [],
    createdAt: '2026-10-12T12:00:00.000Z',
    syncStatus: 'PENDING_SYNC',
  })

  render(<OrdersList orders={[]} isAdmin={false} userId="seller-1" />)
  fireEvent.click(screen.getByRole('tab', { name: /Pedidos não sincronizados/ }))

  expect(await screen.findByText('Aguardando sincronização')).toBeInTheDocument()
  expect(screen.getByText('Erro na sincronização')).toBeInTheDocument()
  expect(screen.getByText('Validação recusada pelo servidor.')).toBeInTheDocument()
  expect(screen.getByText('customer-1')).toBeInTheDocument()
  expect(screen.queryByText('customer-3')).not.toBeInTheDocument()
})