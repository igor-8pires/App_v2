"use server";

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'

// --- SCHEMAS DE VALIDAÇÃO ZOD ---

// Preço Base por Localidade
const setBasePriceSchema = z.object({
  productId: z.string().min(1, 'Selecione um produto'),
  locationId: z.string().min(1, 'Selecione uma localidade'),
  price: z.number().positive('O preço base deve ser maior que zero'),
})

// Configuração Comercial do Vendedor
const updateSellerProfileSchema = z.object({
  sellerId: z.string().min(1, 'Selecione um vendedor'),
  defaultMarginPercent: z.number().min(0, 'A margem padrão não pode ser negativa'),
  minMarginPercent: z.number().min(0, 'A margem mínima não pode ser negativa'),
  maxMarginPercent: z.number().min(0, 'A margem máxima não pode ser negativa'),
  allowOrderMarginChange: z.boolean(),
}).refine((data) => data.minMarginPercent <= data.defaultMarginPercent, {
  message: 'A margem mínima deve ser menor ou igual à margem padrão',
  path: ['minMarginPercent'],
}).refine((data) => data.defaultMarginPercent <= data.maxMarginPercent, {
  message: 'A margem padrão deve ser menor ou igual à margem máxima',
  path: ['defaultMarginPercent'],
})

type SetBasePriceInput = z.infer<typeof setBasePriceSchema>
type UpdateSellerProfileInput = z.infer<typeof updateSellerProfileSchema>

const quantityDiscountSchema = z.object({
  id: z.string().optional(),
  sellerId: z.string().min(1, 'Selecione um vendedor'),
  minQuantity: z.number().int().min(1, 'A quantidade mínima deve ser maior que zero'),
  maxQuantity: z.number().int().min(1).nullable(),
  discountPercent: z.number().gt(0).max(100, 'O desconto máximo é 100%'),
  active: z.boolean(),
}).refine((data) => data.maxQuantity === null || data.maxQuantity >= data.minQuantity, {
  message: 'A quantidade máxima deve ser maior ou igual à mínima',
  path: ['maxQuantity'],
})

type SaveQuantityDiscountInput = z.infer<typeof quantityDiscountSchema>

// --- SERVER ACTIONS ---

// Server Action: Definir/Atualizar Preço Base por Localidade (com AuditLog)
export async function setBasePrice(data: SetBasePriceInput) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return { success: false, error: 'Apenas administradores podem alterar o preço base.' }
  }

  const parsed = setBasePriceSchema.safeParse(data)
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors }
  }

  const { productId, locationId, price } = parsed.data

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Cria ou atualiza o registro de Preço Base
      const basePrice = await tx.basePrice.upsert({
        where: {
          productId_locationId: { productId, locationId },
        },
        update: { price, active: true },
        create: { productId, locationId, price, active: true },
      })

      // Auditoria obrigatória para alteração de Preço Base
      await tx.auditLog.create({
        data: {
          userId: session.user.id,
          action: 'UPDATE_BASE_PRICE',
          entity: 'BasePrice',
          entityId: basePrice.id,
          metadata: JSON.stringify({ productId, locationId, newPrice: price }),
        },
      })

      return basePrice
    })

    revalidatePath('/dashboard/precos')
    return { success: true, data: result }
  } catch {
    return { success: false, error: 'Erro ao registrar preço base.' }
  }
}

// Server Action: Definir Margens do Vendedor (com AuditLog)
export async function updateSellerProfile(data: UpdateSellerProfileInput) {
  const session = await auth()
  if (!session || session.user.role !== 'ADMIN') {
    return { success: false, error: 'Vendedores não podem alterar sua própria margem padrão.' }
  }

  const parsed = updateSellerProfileSchema.safeParse(data)
  if (!parsed.success) {
    return { success: false, errors: parsed.error.flatten().fieldErrors }
  }

  const { sellerId, defaultMarginPercent, minMarginPercent, maxMarginPercent, allowOrderMarginChange } = parsed.data

  try {
    const result = await prisma.$transaction(async (tx) => {
      const profile = await tx.sellerProfile.upsert({
        where: { sellerId },
        update: {
          defaultMarginPercent,
          minMarginPercent,
          maxMarginPercent,
          allowOrderMarginChange,
        },
        create: {
          sellerId,
          defaultMarginPercent,
          minMarginPercent,
          maxMarginPercent,
          allowOrderMarginChange,
          active: true,
        },
      })

      // Auditoria obrigatória para alteração de Margens
      await tx.auditLog.create({
        data: {
          userId: session.user.id,
          action: 'UPDATE_SELLER_PROFILE',
          entity: 'SellerProfile',
          entityId: profile.id,
          metadata: JSON.stringify({ sellerId, defaultMarginPercent, minMarginPercent, maxMarginPercent, allowOrderMarginChange }),
        },
      })

      return profile
    })

    revalidatePath('/dashboard/precos')
    return { success: true, data: result }
    } catch {
        return { success: false, error: 'Erro ao atualizar perfil de margem do vendedor.' }
      }
  }

    export async function saveQuantityDiscount(data: SaveQuantityDiscountInput) {
      const session = await auth()
      if (!session || session.user.role !== 'ADMIN') {
        return { success: false, error: 'Apenas administradores podem gerenciar descontos por volume.' }
      }

      const parsed = quantityDiscountSchema.safeParse(data)
      if (!parsed.success) {
        return { success: false, errors: parsed.error.flatten().fieldErrors }
      }

      const { id, sellerId, minQuantity, maxQuantity, discountPercent, active } = parsed.data

      try {
        const result = await prisma.$transaction(async (tx) => {
          if (active) {
            const activeDiscounts = await tx.quantityDiscount.findMany({
              where: {
                sellerId,
                active: true,
                ...(id ? { id: { not: id } } : {}),
              },
              select: { minQuantity: true, maxQuantity: true },
            })

            const hasOverlap = activeDiscounts.some((discount) =>
              minQuantity <= (discount.maxQuantity ?? Number.POSITIVE_INFINITY) &&
              (maxQuantity ?? Number.POSITIVE_INFINITY) >= discount.minQuantity,
            )

            if (hasOverlap) {
              return {
                success: false as const,
                error: 'Esta faixa se sobrepõe a outra faixa ativa deste vendedor.',
              }
            }
          }

          const discount = id
            ? await tx.quantityDiscount.update({
                where: { id },
                data: { sellerId, minQuantity, maxQuantity, discountPercent, active },
              })
            : await tx.quantityDiscount.create({
                data: { sellerId, minQuantity, maxQuantity, discountPercent, active },
              })

          await tx.auditLog.create({
            data: {
              userId: session.user.id,
              action: id ? 'UPDATE_QUANTITY_DISCOUNT' : 'CREATE_QUANTITY_DISCOUNT',
              entity: 'QuantityDiscount',
              entityId: discount.id,
              metadata: JSON.stringify({ sellerId, minQuantity, maxQuantity, discountPercent, active }),
            },
          })

          return { success: true as const, data: discount }
        })

        if (result.success) revalidatePath('/dashboard/precos')
        return result
      } catch {
        return { success: false, error: 'Erro ao salvar desconto por volume.' }
      }
    }
