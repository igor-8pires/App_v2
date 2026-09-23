// src/app/pedidos/novo/actions.ts
"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateItemPrice, PricingError } from "@/lib/pricing";

const itemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  marginPercent: z.coerce.number().optional(),
  finalUnitPrice: z.coerce.number().positive().optional(),
});

export async function calculateItemPriceAction(input: {
  customerId: string;
  productId: string;
  quantity: number;
  marginPercent?: number;
  finalUnitPrice?: number;
}) {
  const session = await auth();

  if (!session?.user || !["ADMIN", "VENDEDOR"].includes(session.user.role)) {
    return { error: "Não autorizado." };
  }

  try {
    const data = await calculateItemPrice({
      sellerId: session.user.id,
      customerId: input.customerId,
      productId: input.productId,
      quantity: input.quantity,
      requestedMarginPercent: input.marginPercent,
      requestedUnitPrice: input.finalUnitPrice,
    });
    return { data };
  } catch (error) {
    if (error instanceof PricingError) {
      return { error: error.message };
    }
    console.error(error);
    return { error: "Erro ao calcular preço." };
  }
}

const createOrderSchema = z.object({
  customerId: z.string().min(1),
  items: z.array(itemSchema).min(1),
});

export async function createOrderAction(
  input: z.infer<typeof createOrderSchema>,
) {
  const session = await auth();

  if (!session?.user || !["ADMIN", "VENDEDOR"].includes(session.user.role)) {
    return { error: "Não autorizado." };
  }

  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Dados inválidos." };
  }

  const sellerId = session.user.id;
  const { customerId, items } = parsed.data;

  try {
    // Recalcula TUDO no backend, ignorando qualquer preço vindo do
    // cliente — design.md §4: "o preço final nunca deve ser calculado
    // ou validado somente no frontend".
    const calculatedItems = await Promise.all(
      items.map((item) =>
        calculateItemPrice({
          sellerId,
          customerId,
          productId: item.productId,
          quantity: item.quantity,
          requestedMarginPercent: item.marginPercent,
          requestedUnitPrice: item.finalUnitPrice,
        }),
      ),
    );

    const insufficientStock = calculatedItems.find((item) => !item.stockOk);
    if (insufficientStock) {
      return {
        error: `Estoque insuficiente para ${insufficientStock.productName} (disponível: ${insufficientStock.availableStock}).`,
      };
    }

    const subtotal = calculatedItems.reduce(
      (sum, item) => sum + item.basePrice * item.quantity,
      0,
    );
    const total = calculatedItems.reduce((sum, item) => sum + item.total, 0);
    const discount = subtotal - total;
    const appliedMarginPercent = calculatedItems[0]?.marginPercent ?? 0;
    const defaultMarginPercent = calculatedItems[0]?.defaultMarginPercent ?? 0;

    // Tudo dentro de uma transação: se qualquer passo falhar, nada é
    // salvo — design.md §7.
    const order = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: {
          customerId,
          sellerId,
          status: "CONFIRMED",
          defaultMarginPercent,
          appliedMarginPercent,
          subtotal,
          discount,
          total,
          items: {
            create: calculatedItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              basePrice: item.basePrice,
              marginPercent: item.marginPercent,
              quantityDiscountPercent: item.discountPercent,
              unitPrice: item.unitPrice,
              total: item.total,
            })),
          },
        },
      });

      for (const item of calculatedItems) {
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            userId: sellerId,
            orderId: createdOrder.id,
            type: "OUT",
            quantity: item.quantity,
            reason: `Venda - pedido ${createdOrder.id}`,
          },
        });
      }

      await tx.delivery.create({
        data: {
          orderId: createdOrder.id,
          status: "ASSIGNED",
        },
      });

      await tx.auditLog.create({
        data: {
          userId: sellerId,
          action: "CREATE_ORDER",
          entity: "Order",
          entityId: createdOrder.id,
          metadata: JSON.stringify({
            total,
            itemCount: calculatedItems.length,
          }),
        },
      });

      return createdOrder;
    });

    return { success: true, orderId: order.id };
  } catch (error) {
    if (error instanceof PricingError) {
      return { error: error.message };
    }
    console.error(error);
    return { error: "Erro ao criar pedido." };
  }
}
