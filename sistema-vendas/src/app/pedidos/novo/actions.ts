// src/app/pedidos/novo/actions.ts
"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateItemPrice, PricingError } from "@/lib/pricing";
import { convertToBaseUnit, StockUnitError } from "@/lib/stock-unit";

const itemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  enteredUnit: z.string().min(1).optional(),
  marginPercent: z.coerce.number().optional(),
  finalUnitPrice: z.coerce.number().positive().optional(),
});

async function calculateOrderItemPrice({
  sellerId,
  customerId,
  item,
}: {
  sellerId: string;
  customerId: string;
  item: z.infer<typeof itemSchema>;
}) {
  const product = await prisma.product.findUnique({
    where: { id: item.productId },
    select: {
      unit: true,
      purchaseUnit: true,
      unitsPerPurchaseUnit: true,
    },
  });

  if (!product) throw new PricingError("Produto não encontrado ou inativo.");

  const enteredUnit = item.enteredUnit ?? product.unit;
  let stockQuantity: number;
  try {
    stockQuantity = convertToBaseUnit({
      enteredQuantity: item.quantity,
      enteredUnit,
      productUnit: product.unit,
      purchaseUnit: product.purchaseUnit,
      unitsPerPurchaseUnit: product.unitsPerPurchaseUnit,
    });
  } catch (error) {
    if (error instanceof StockUnitError) {
      throw new PricingError(error.message);
    }
    throw error;
  }

  if (!Number.isInteger(stockQuantity)) {
    throw new PricingError("A conversão deve resultar em uma quantidade inteira da unidade base.");
  }

  const unitFactor = enteredUnit === product.unit
    ? 1
    : product.unitsPerPurchaseUnit ?? 0;
  if (unitFactor <= 0) {
    throw new PricingError("Fator de conversão inválido para a unidade selecionada.");
  }

  const calculated = await calculateItemPrice({
    sellerId,
    customerId,
    productId: item.productId,
    quantity: stockQuantity,
    requestedMarginPercent: item.marginPercent,
    requestedUnitPrice:
      item.finalUnitPrice === undefined
        ? undefined
        : item.finalUnitPrice / unitFactor,
  });

  return {
    ...calculated,
    quantity: item.quantity,
    enteredQuantity: item.quantity,
    enteredUnit,
    stockQuantity,
    basePrice: calculated.basePrice * unitFactor,
    unitPrice: calculated.unitPrice * unitFactor,
  };
}

export async function calculateItemPriceAction(input: {
  customerId: string;
  productId: string;
  quantity: number;
  enteredUnit?: string;
  marginPercent?: number;
  finalUnitPrice?: number;
}) {
  const session = await auth();

  if (!session?.user || !["ADMIN", "VENDEDOR"].includes(session.user.role)) {
    return { error: "Não autorizado." };
  }

  try {
    const data = await calculateOrderItemPrice({
      sellerId: session.user.id,
      customerId: input.customerId,
      item: {
        productId: input.productId,
        quantity: input.quantity,
        enteredUnit: input.enteredUnit,
        marginPercent: input.marginPercent,
        finalUnitPrice: input.finalUnitPrice,
      },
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
        calculateOrderItemPrice({
          sellerId,
          customerId,
          item,
        }),
      ),
    );

    const requestedStockByProduct = calculatedItems.reduce((totals, item) => {
      totals.set(
        item.productId,
        (totals.get(item.productId) ?? 0) + item.stockQuantity,
      );
      return totals;
    }, new Map<string, number>());
    const insufficientStock = calculatedItems.find(
      (item) =>
        !item.stockOk ||
        (requestedStockByProduct.get(item.productId) ?? 0) > item.availableStock,
    );
    if (insufficientStock) {
      return {
        error: `Estoque insuficiente para ${insufficientStock.productName} (disponível: ${insufficientStock.availableStock}).`,
      };
    }

    const subtotal = calculatedItems.reduce(
      (sum, item) =>
        sum + item.basePrice * (1 + item.marginPercent / 100) * item.quantity,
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
              quantity: item.stockQuantity,
              enteredQuantity: item.enteredQuantity,
              enteredUnit: item.enteredUnit,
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
            quantity: item.stockQuantity,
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
