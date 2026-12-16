import type { Prisma } from '../generated/prisma/client.js';
import { computeTotals, subtotalCents, type TabTotals } from './tab-totals.js';
import type { TabDetail, TabItem, TabSummary } from './tabs.schemas.js';

const userRefSelect = { id: true, name: true } as const;

/** O mínimo para montar um `TabSummary`. */
export const tabSummaryInclude = {
  diningTable: { select: { id: true, number: true } },
  openedBy: { select: userRefSelect },
  items: {
    select: { quantity: true, unitPriceCents: true, canceledAt: true },
  },
} satisfies Prisma.TabInclude;

/** Tudo o que `toTabDetail` usa, mais a taxa de serviço do restaurante. */
export const tabDetailInclude = {
  restaurant: { select: { serviceFeePercent: true } },
  diningTable: { select: { id: true, number: true } },
  openedBy: { select: userRefSelect },
  closedBy: { select: userRefSelect },
  reopenedBy: { select: userRefSelect },
  items: {
    // Ordem de lançamento (o lote mantém a ordem do pedido).
    orderBy: { seq: 'asc' },
    include: {
      product: { select: { name: true } },
      createdBy: { select: userRefSelect },
      canceledBy: { select: userRefSelect },
    },
  },
} satisfies Prisma.TabInclude;

export type TabSummaryRow = Prisma.TabGetPayload<{
  include: typeof tabSummaryInclude;
}>;
export type TabDetailRow = Prisma.TabGetPayload<{
  include: typeof tabDetailInclude;
}>;
type TabItemRow = TabDetailRow['items'][number];

/** OPEN: pré-conta calculada na hora; CLOSED: valores congelados; CANCELED: zeros. */
function totalsOf(tab: TabSummaryRow, serviceFeePercent: number): TabTotals {
  switch (tab.status) {
    case 'OPEN':
      return computeTotals(subtotalCents(tab.items), serviceFeePercent);
    case 'CLOSED':
      return {
        subtotalCents: tab.subtotalCents ?? 0,
        serviceFeeCents: tab.serviceFeeCents ?? 0,
        totalCents: tab.totalCents ?? 0,
      };
    case 'CANCELED':
      return { subtotalCents: 0, serviceFeeCents: 0, totalCents: 0 };
  }
}

export function toTabSummary(
  tab: TabSummaryRow,
  serviceFeePercent: number,
): TabSummary {
  return {
    id: tab.id,
    number: tab.number,
    status: tab.status,
    diningTable: tab.diningTable
      ? { id: tab.diningTable.id, number: tab.diningTable.number }
      : null,
    customerName: tab.customerName,
    openedAt: tab.openedAt.toISOString(),
    openedBy: { id: tab.openedBy.id, name: tab.openedBy.name },
    closedAt: tab.closedAt?.toISOString() ?? null,
    activeItemCount: tab.items.filter((item) => !item.canceledAt).length,
    totals: totalsOf(tab, serviceFeePercent),
  };
}

function toTabItem(item: TabItemRow): TabItem {
  return {
    id: item.id,
    productId: item.productId,
    productName: item.product.name,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    totalCents: item.quantity * item.unitPriceCents,
    notes: item.notes,
    createdAt: item.createdAt.toISOString(),
    createdBy: { id: item.createdBy.id, name: item.createdBy.name },
    canceledAt: item.canceledAt?.toISOString() ?? null,
    canceledBy: item.canceledBy
      ? { id: item.canceledBy.id, name: item.canceledBy.name }
      : null,
    cancelReason: item.cancelReason,
  };
}

export function toTabDetail(
  tab: TabDetailRow,
  serviceFeePercent: number,
): TabDetail {
  return {
    ...toTabSummary(tab, serviceFeePercent),
    items: tab.items.map(toTabItem),
    closedBy: tab.closedBy
      ? { id: tab.closedBy.id, name: tab.closedBy.name }
      : null,
    cancelReason: tab.cancelReason,
    reopenedAt: tab.reopenedAt?.toISOString() ?? null,
    reopenedBy: tab.reopenedBy
      ? { id: tab.reopenedBy.id, name: tab.reopenedBy.name }
      : null,
    reopenReason: tab.reopenReason,
  };
}
