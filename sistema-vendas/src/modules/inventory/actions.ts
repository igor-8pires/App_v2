'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'

// --- SCHEMAS DE VALIDAÇÃO ZOD ---

const stockMovementTypeSchema = z.enum(['IN', 'OUT', 'ADJUSTMENT'])

const createStockMovementSchema = z.object({
  productId: z.string().min(1, 'Selecione um produto'),
  type: stockMovementTypeSchema,
  quantity: z.number().int('A quantidade deve ser um número inteiro').positive('A quantidade deve ser maior que zero'),
  reason: z.string().min(3, 'O motivo/observação é obrigatório (mínimo 3 caracteres)'),
})

type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>

// Helper interno para calcular saldo atual do produto no banco
export async function getProductCurrentStock(productId: string): Promise<number> {
  const movements = await prisma.stockMovement.findMany({
    where: { productId },
    select: { type: true, quantity: true },
  })

  return movements.reduce((acc, m) => {
    if (m.type === 'IN') return acc + m.quantity
    if (m.type === 'OUT') return acc - m.quantity
    if (m.type === 'ADJUSTMENT') return acc + m.quantity // Ajustes podem ser positivos ou negativos dependendo do sinal, aqui consideramos quantidade relativa
    return acc
  }, 0)
}

export async function getInventoryPageData() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: {
      category: { select: { name: true } },
      stockMovements: { select: { type: true, quantity: true } },
    },
    orderBy: { name: 'asc' },
  })

  const summary = products.map((product) => {
    const currentStock = product.stockMovements.reduce((total, movement) => {
      if (movement.type === 'OUT') return total - movement.quantity
      return total + movement.quantity
    }, 0)
    const costPrice = Number(product.costPrice)
    const status = currentStock <= 0
      ? 'OUT_OF_STOCK'
      : currentStock <= 10
        ? 'LOW_STOCK'
        : 'IN_STOCK'

    return {
      id: product.id,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      categoryName: product.category?.name || 'Sem categoria',
      costPrice,
      currentStock,
      status,
      totalStockValue: currentStock > 0 ? currentStock * costPrice : 0,
    }
  })

  const movements = await prisma.stockMovement.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { name: true, sku: true } },
      user: { select: { name: true } },
    },
  })

  const initialMovements = movements.map((movement) => ({
    id: movement.id,
    productId: movement.productId,
    productName: movement.product?.name || 'Produto Removido',
    sku: movement.product?.sku || '-',
    userId: movement.userId,
    userName: movement.user?.name || 'Sistema',
    orderId: movement.orderId,
    type: movement.type,
    quantity: movement.quantity,
    reason: movement.reason,
    createdAt: movement.createdAt.toISOString(),
  }))

  return {
    summary,
    movements: initialMovements,
    metrics: {
      totalProducts: summary.length,
      totalItemsInStock: summary.reduce((total, item) => total + Math.max(0, item.currentStock), 0),
      lowStockCount: summary.filter((item) => item.status === 'LOW_STOCK').length,
      outOfStockCount: summary.filter((item) => item.status === 'OUT_OF_STOCK').length,
      totalStockValue: summary.reduce((total, item) => total + item.totalStockValue, 0),
    },
  }
}

// --- SERVER ACTIONS ---

/**
 * Server Action: Movimentação Manual de Estoque (Entrada, Saída ou Ajuste)
 * Requer perfil ADMIN ou permissão de gerenciamento de estoque.
 */
export async function createStockMovement(data: CreateStockMovementInput) {
  const session = await auth()
  if (!session || !['ADMIN'].includes(session.user.role)) {
    return { success: false, error: 'Acesso negado. Apenas administradores podem registrar movimentações manuais.' }
  }

  const parsed = createStockMovementSchema.safeParse(data)
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors }
  }

  const { productId, type, quantity, reason } = parsed.data

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Validar se o produto existe
      const product = await tx.product.findUnique({
        where: { id: productId },
      })

      if (!product) {
        throw new Error('Produto não encontrado.')
      }

      // Se for Saída (OUT), verificar se há estoque suficiente
      if (type === 'OUT') {
        const currentStock = await getProductCurrentStock(productId)
        if (currentStock < quantity) {
          throw new Error(`Estoque insuficiente. Saldo atual: ${currentStock} unidades, tentativa de saída: ${quantity}.`)
        }
      }

      // Registra a movimentação
      const movement = await tx.stockMovement.create({
        data: {
          productId,
          userId: session.user.id,
          type,
          quantity,
          reason,
        },
      })

      // Registra no AuditLog para rastreabilidade
      await tx.auditLog.create({
        data: {
          userId: session.user.id,
          action: 'STOCK_MOVEMENT',
          entity: 'StockMovement',
          entityId: movement.id,
          metadata: JSON.stringify({
            productId,
            productName: product.name,
            type,
            quantity,
            reason,
          }),
        },
      })

      return movement
    })

    revalidatePath('/dashboard/estoque')
    revalidatePath('/estoque')
    return { success: true, data: result }
  } catch (error: any) {
    return { success: false, error: error.message || 'Erro ao registrar movimentação de estoque.' }
  }
}

/**
 * Server Action Interna: Baixa Automática de Estoque na Confirmação de Pedido
 */
export async function processOrderStockOut(orderId: string, userId: string, items: { productId: string; quantity: number }[]) {
  return await prisma.$transaction(async (tx) => {
    for (const item of items) {
      // Calcula estoque atual
      const movements = await tx.stockMovement.findMany({
        where: { productId: item.productId },
        select: { type: true, quantity: true },
      })

      const currentStock = movements.reduce((acc, m) => {
        if (m.type === 'IN') return acc + m.quantity
        if (m.type === 'OUT') return acc - m.quantity
        return acc + m.quantity
      }, 0)

      if (currentStock < item.quantity) {
        throw new Error(`Estoque insuficiente para o produto ID ${item.productId}. Disponível: ${currentStock}, Solicitado: ${item.quantity}.`)
      }

      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          userId,
          orderId,
          type: 'OUT',
          quantity: item.quantity,
          reason: `Baixa automática referente à confirmação do Pedido #${orderId}`,
        },
      })
    }
  })
}

/**
 * Server Action Interna: Devolução de Estoque ao Cancelar Pedido
 */
export async function processOrderStockReturn(orderId: string, userId: string, items: { productId: string; quantity: number }[]) {
  return await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          userId,
          orderId,
          type: 'IN',
          quantity: item.quantity,
          reason: `Estorno de estoque referente ao cancelamento do Pedido #${orderId}`,
        },
      })
    }
  })
}
