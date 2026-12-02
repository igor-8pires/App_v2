// src/lib/pricing-core.ts
//
// Regras de preço PURAS (sem Prisma, sem I/O). Compartilhadas entre o
// servidor Next.js (src/lib/pricing.ts) e o app Capacitor (mobile/), que
// calcula pedidos lendo o SQLite local (local.db).

import { convertToBaseUnit, StockUnitError } from "./stock-unit";

export class PricingError extends Error {}

export type SellerMarginConfig = {
  defaultMarginPercent: number;
  minMarginPercent: number;
  maxMarginPercent: number;
  allowOrderMarginChange: boolean;
};

export type QuantityDiscountRule = {
  categoryId: string | null;
  productId: string | null;
  baseUnit: string | null;
  unit: string | null;
  minQuantity: number;
  maxQuantity: number | null;
  discountPercent: number;
};

export type QuantityDiscountOrderItem = {
  productId: string;
  categoryId: string;
  baseUnit: string;
  purchaseUnit: string | null;
  unitsPerPurchaseUnit: number | null;
  baseQuantity: number;
};

function quantityInUnit(item: QuantityDiscountOrderItem, unit: string) {
  if (unit === item.baseUnit) return item.baseQuantity;
  if (
    unit === item.purchaseUnit &&
    item.unitsPerPurchaseUnit !== null &&
    item.unitsPerPurchaseUnit > 0
  ) {
    return item.baseQuantity / item.unitsPerPurchaseUnit;
  }
  return null;
}

function matchingRule(
  rules: QuantityDiscountRule[],
  quantityForRule: (rule: QuantityDiscountRule) => number | null,
) {
  return rules
    .map((rule) => ({ rule, quantity: quantityForRule(rule) }))
    .filter(
      ({ rule, quantity }) =>
        quantity !== null &&
        rule.minQuantity <= quantity &&
        (rule.maxQuantity === null || quantity <= rule.maxQuantity),
    )
    .sort((left, right) => right.rule.minQuantity - left.rule.minQuantity)[0]
    ?.rule;
}

export function resolveQuantityDiscountPercents(
  rules: QuantityDiscountRule[],
  items: QuantityDiscountOrderItem[],
): number[] {
  return items.map((item) => {
    const productRule = matchingRule(
      rules.filter(
        (rule) =>
          rule.productId === item.productId &&
          rule.categoryId === null &&
          rule.baseUnit === item.baseUnit,
      ),
      (rule) =>
        items
          .filter((candidate) => candidate.productId === item.productId)
          .reduce((total, candidate) => {
            const quantity = quantityInUnit(candidate, rule.unit ?? "");
            return total + (quantity ?? 0);
          }, 0),
    );
    if (productRule) return productRule.discountPercent;

    const categoryRule = matchingRule(
      rules.filter(
        (rule) =>
          rule.categoryId === item.categoryId &&
          rule.productId === null &&
          rule.baseUnit === item.baseUnit,
      ),
      (rule) => {
        if (quantityInUnit(item, rule.unit ?? "") === null) return null;
        return items
          .filter(
            (candidate) =>
              candidate.categoryId === item.categoryId &&
              candidate.baseUnit === item.baseUnit,
          )
          .reduce((total, candidate) => {
            const quantity = quantityInUnit(candidate, rule.unit ?? "");
            return total + (quantity ?? 0);
          }, 0);
      },
    );
    if (categoryRule) return categoryRule.discountPercent;

    const globalRule = matchingRule(
      rules.filter(
        (rule) =>
          rule.categoryId === null &&
          rule.productId === null &&
          rule.unit === null &&
          rule.baseUnit === null,
      ),
      () => item.baseQuantity,
    );
    return globalRule?.discountPercent ?? 0;
  });
}

/**
 * spec.md §18 — o vendedor só pode alterar a margem se
 * allowOrderMarginChange = true, e sempre dentro de min/max.
 */
export function resolveMarginPercent({
  sellerConfig,
  requestedMarginPercent,
}: {
  sellerConfig: SellerMarginConfig;
  requestedMarginPercent?: number | null;
}): number {
  if (requestedMarginPercent === undefined || requestedMarginPercent === null) {
    return sellerConfig.defaultMarginPercent;
  }

  if (requestedMarginPercent === sellerConfig.defaultMarginPercent) {
    return requestedMarginPercent;
  }

  if (!sellerConfig.allowOrderMarginChange) {
    throw new PricingError("Este vendedor não pode alterar a margem no pedido.");
  }

  if (
    requestedMarginPercent < sellerConfig.minMarginPercent ||
    requestedMarginPercent > sellerConfig.maxMarginPercent
  ) {
    throw new PricingError(
      `Margem deve estar entre ${sellerConfig.minMarginPercent}% e ${sellerConfig.maxMarginPercent}%.`,
    );
  }

  return requestedMarginPercent;
}

/**
 * spec.md §10 — fórmula oficial:
 * precoComMargem = precoBase × (1 + margem / 100)
 * precoFinal = precoComMargem × (1 - desconto / 100)
 */
export function calculateFinalPrice({
  basePrice,
  marginPercent,
  discountPercent,
}: {
  basePrice: number;
  marginPercent: number;
  discountPercent: number;
}) {
  const precoComMargem = basePrice * (1 + marginPercent / 100);
  const unitPrice = precoComMargem * (1 - discountPercent / 100);

  return { precoComMargem, unitPrice };
}

// ---------------------------------------------------------------------------
// Precificação de pedido completa, a partir de dados já carregados.
// ---------------------------------------------------------------------------

export type PricingProduct = {
  id: string;
  name: string;
  active: boolean;
  categoryId: string;
  unit: string;
  purchaseUnit: string | null;
  unitsPerPurchaseUnit: number | null;
};

export type PricingContext = {
  customer: { id: string; locationId: string } | null;
  sellerProfile: (SellerMarginConfig & { active: boolean }) | null;
  products: Map<string, PricingProduct>;
  /** Preço base ativo do produto na localidade, ou null se não existir. */
  getBasePrice: (productId: string, locationId: string) => { price: number; active: boolean } | null;
  quantityDiscountRules: QuantityDiscountRule[];
  /** Estoque disponível (unidade base) por produto. */
  stockByProduct: Map<string, number>;
};

export type OrderItemInput = {
  productId: string;
  quantity: number;
  enteredUnit?: string;
  marginPercent?: number;
  finalUnitPrice?: number;
};

export type PricedOrderItem = {
  productId: string;
  productName: string;
  quantity: number;
  enteredQuantity: number;
  enteredUnit: string;
  stockQuantity: number;
  basePrice: number;
  marginPercent: number;
  discountPercent: number;
  unitPrice: number;
  total: number;
  standardPrice: number;
  priceWasEdited: boolean;
  availableStock: number;
  stockOk: boolean;
  defaultMarginPercent: number;
  minMarginPercent: number;
  maxMarginPercent: number;
  allowOrderMarginChange: boolean;
};

function toBaseQuantity(item: OrderItemInput, product: PricingProduct) {
  const enteredUnit = item.enteredUnit ?? product.unit;
  let baseQuantity: number;
  try {
    baseQuantity = convertToBaseUnit({
      enteredQuantity: item.quantity,
      enteredUnit,
      productUnit: product.unit,
      purchaseUnit: product.purchaseUnit,
      unitsPerPurchaseUnit: product.unitsPerPurchaseUnit,
    });
  } catch (error) {
    if (error instanceof StockUnitError) throw new PricingError(error.message);
    throw error;
  }

  if (!Number.isInteger(baseQuantity)) {
    throw new PricingError("A conversão deve resultar em uma quantidade inteira da unidade base.");
  }

  return { enteredUnit, baseQuantity };
}

/**
 * Mesmo algoritmo de `calculateOrderItemsPrice` (servidor), mas puro:
 * conversão de unidade -> desconto por quantidade -> margem -> preço final
 * -> conferência de estoque.
 */
export function priceOrderItems(ctx: PricingContext, items: OrderItemInput[]): PricedOrderItem[] {
  if (!ctx.customer) throw new PricingError("Cliente não encontrado.");
  const sellerProfile = ctx.sellerProfile;
  if (!sellerProfile || !sellerProfile.active) {
    throw new PricingError("Perfil comercial do vendedor não configurado.");
  }
  const customer = ctx.customer;

  const prepared = items.map((item) => {
    const product = ctx.products.get(item.productId);
    if (!product || !product.active) throw new PricingError("Produto não encontrado ou inativo.");
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new PricingError("Quantidade deve ser um número inteiro maior que zero.");
    }
    return { item, product, ...toBaseQuantity(item, product) };
  });

  const discounts = resolveQuantityDiscountPercents(
    ctx.quantityDiscountRules,
    prepared.map(({ product, baseQuantity }) => ({
      productId: product.id,
      categoryId: product.categoryId,
      baseUnit: product.unit,
      purchaseUnit: product.purchaseUnit,
      unitsPerPurchaseUnit: product.unitsPerPurchaseUnit,
      baseQuantity,
    })),
  );

  return prepared.map(({ item, product, enteredUnit, baseQuantity }, index) => {
    const unitFactor = enteredUnit === product.unit ? 1 : product.unitsPerPurchaseUnit ?? 0;
    if (unitFactor <= 0) {
      throw new PricingError("Fator de conversão inválido para a unidade selecionada.");
    }

    const basePriceRecord = ctx.getBasePrice(product.id, customer.locationId);
    if (!basePriceRecord || !basePriceRecord.active) {
      throw new PricingError("Não há preço base cadastrado para esse produto nessa localidade.");
    }

    const discountPercent = discounts[index] ?? 0;
    const requestedUnitPrice =
      item.finalUnitPrice === undefined ? undefined : item.finalUnitPrice / unitFactor;

    const standardPrice = calculateFinalPrice({
      basePrice: basePriceRecord.price,
      marginPercent: sellerProfile.defaultMarginPercent,
      discountPercent,
    }).unitPrice;

    const priceWasEdited =
      requestedUnitPrice != null && Math.abs(requestedUnitPrice - standardPrice) > 0.005;

    let marginPercent: number;
    if (requestedUnitPrice != null) {
      if (!Number.isFinite(requestedUnitPrice) || requestedUnitPrice <= 0) {
        throw new PricingError("O preço final deve ser maior que zero.");
      }
      const priceBeforeDiscount = requestedUnitPrice / (1 - discountPercent / 100);
      marginPercent = resolveMarginPercent({
        sellerConfig: sellerProfile,
        requestedMarginPercent: (priceBeforeDiscount / basePriceRecord.price - 1) * 100,
      });
    } else {
      marginPercent = resolveMarginPercent({
        sellerConfig: sellerProfile,
        requestedMarginPercent: item.marginPercent,
      });
    }

    const baseUnitPrice =
      requestedUnitPrice ??
      calculateFinalPrice({ basePrice: basePriceRecord.price, marginPercent, discountPercent }).unitPrice;
    const availableStock = ctx.stockByProduct.get(product.id) ?? 0;
    const unitPrice = baseUnitPrice * unitFactor;

    return {
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      enteredQuantity: item.quantity,
      enteredUnit,
      stockQuantity: baseQuantity,
      basePrice: basePriceRecord.price * unitFactor,
      marginPercent,
      discountPercent,
      unitPrice,
      total: baseUnitPrice * baseQuantity,
      standardPrice,
      priceWasEdited,
      availableStock,
      stockOk: availableStock >= baseQuantity,
      defaultMarginPercent: sellerProfile.defaultMarginPercent,
      minMarginPercent: sellerProfile.minMarginPercent,
      maxMarginPercent: sellerProfile.maxMarginPercent,
      allowOrderMarginChange: sellerProfile.allowOrderMarginChange,
    };
  });
}

/** Primeiro item cujo total pedido (somando linhas do mesmo produto) excede o estoque. */
export function findInsufficientStock(items: PricedOrderItem[]) {
  const requested = new Map<string, number>();
  for (const item of items) {
    requested.set(item.productId, (requested.get(item.productId) ?? 0) + item.stockQuantity);
  }
  return items.find(
    (item) => !item.stockOk || (requested.get(item.productId) ?? 0) > item.availableStock,
  );
}

/** Totais do pedido — mesma conta do createOrderAction. */
export function summarizeOrder(items: PricedOrderItem[]) {
  // basePrice e quantity estão na unidade digitada (como no servidor).
  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      item.basePrice *
        (1 + item.defaultMarginPercent / 100) *
        (1 - item.discountPercent / 100) *
        item.quantity,
    0,
  );
  const total = items.reduce((sum, item) => sum + item.total, 0);
  return {
    subtotal,
    total,
    discount: Math.max(subtotal - total, 0),
    appliedMarginPercent: items[0]?.marginPercent ?? 0,
    defaultMarginPercent: items[0]?.defaultMarginPercent ?? 0,
  };
}
