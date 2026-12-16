import { Injectable } from '@nestjs/common';
import { subtotalCents } from '../tabs/tab-totals.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { DiningTableStatus } from './dining-tables.schemas.js';

@Injectable()
export class DiningTablesService {
  constructor(private readonly prisma: PrismaService) {}

  async listStatus(restaurantId: string): Promise<DiningTableStatus[]> {
    const [tables, openTabs] = await Promise.all([
      this.prisma.diningTable.findMany({
        where: { restaurantId, isActive: true },
        select: { id: true, number: true },
        orderBy: { number: 'asc' },
      }),
      this.prisma.tab.findMany({
        where: {
          restaurantId,
          status: 'OPEN',
          diningTableId: { not: null },
        },
        select: {
          diningTableId: true,
          openedAt: true,
          items: {
            select: {
              quantity: true,
              unitPriceCents: true,
              canceledAt: true,
            },
          },
        },
      }),
    ]);

    const byTable = new Map<
      string,
      { count: number; since: Date | null; subtotal: number }
    >();
    for (const tab of openTabs) {
      const key = tab.diningTableId!;
      const acc = byTable.get(key) ?? { count: 0, since: null, subtotal: 0 };
      acc.count += 1;
      acc.subtotal += subtotalCents(tab.items);
      if (!acc.since || tab.openedAt < acc.since) acc.since = tab.openedAt;
      byTable.set(key, acc);
    }

    return tables.map((table) => {
      const acc = byTable.get(table.id);
      return {
        id: table.id,
        number: table.number,
        openTabCount: acc?.count ?? 0,
        openSince: acc?.since?.toISOString() ?? null,
        openSubtotalCents: acc?.subtotal ?? 0,
      };
    });
  }
}
