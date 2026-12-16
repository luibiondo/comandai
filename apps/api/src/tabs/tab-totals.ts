export type TabTotals = {
  subtotalCents: number;
  serviceFeeCents: number;
  totalCents: number;
};

type PricedItem = {
  quantity: number;
  unitPriceCents: number;
  canceledAt: Date | null;
};

/** Soma quantidade × preço unitário dos itens não cancelados. */
export function subtotalCents(items: PricedItem[]): number {
  return items.reduce(
    (sum, item) =>
      item.canceledAt ? sum : sum + item.quantity * item.unitPriceCents,
    0,
  );
}

/** Taxa de serviço arredondada (meio centavo para cima); zero se dispensada. */
export function computeTotals(
  subtotal: number,
  serviceFeePercent: number,
  includeServiceFee = true,
): TabTotals {
  const serviceFeeCents = includeServiceFee
    ? Math.round((subtotal * serviceFeePercent) / 100)
    : 0;
  return {
    subtotalCents: subtotal,
    serviceFeeCents,
    totalCents: subtotal + serviceFeeCents,
  };
}
