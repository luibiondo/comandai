import type { TabDetail, TabItem } from "@/api/types";

const ana = { id: "u1", name: "Ana Souza" };
export const RESTAURANT = { id: "r1", name: "Bar", serviceFeePercent: 10, timezone: "America/Sao_Paulo", dayCutoffHour: 5 };
export const TABLES = [
  { id: "m1", number: 1, isActive: true, openTabCount: 1, openSince: "2026-03-10T12:00:00Z", openSubtotalCents: 5600 },
  { id: "m2", number: 2, isActive: true, openTabCount: 0, openSince: null, openSubtotalCents: 0 },
];
export const item = (over: Partial<TabItem> = {}): TabItem => ({
  id: "i1", productId: "p1", productName: "Cerveja", quantity: 2, unitPriceCents: 1200, totalCents: 2400, notes: null,
  createdAt: "2026-03-10T12:05:00Z", createdBy: ana, canceledAt: null, canceledBy: null, cancelReason: null, ...over,
});
export const tab = (over: Partial<TabDetail> = {}): TabDetail => ({
  id: "t1", number: 7, status: "OPEN", diningTable: { id: "m1", number: 1 }, customerName: "Bia", openedAt: "2026-03-10T12:00:00Z",
  openedBy: ana, closedAt: null, activeItemCount: 1, totals: { subtotalCents: 2400, serviceFeeCents: 240, totalCents: 2640 },
  items: [item()], closedBy: null, cancelReason: null, reopenedAt: null, reopenedBy: null, reopenReason: null, ...over,
});
export const CATALOG = {
  categories: [{ id: "c1", name: "Bebidas", sortOrder: 0 }, { id: "c2", name: "Pratos", sortOrder: 1 }],
  products: [
    { id: "p1", categoryId: "c1", name: "Cerveja", description: null, priceCents: 1200 },
    { id: "p2", categoryId: "c2", name: "Filé à parmegiana", description: null, priceCents: 5800 },
    { id: "p3", categoryId: null, name: "Couvert", description: null, priceCents: 900 },
  ],
};
