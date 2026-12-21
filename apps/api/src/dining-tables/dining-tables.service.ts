import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '../common/domain-error.js';
import { uniqueViolationConstraint } from '../common/prisma-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { subtotalCents } from '../tabs/tab-totals.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateDiningTableRequest,
  DiningTableStatus,
  UpdateDiningTableRequest,
} from './dining-tables.schemas.js';

const NUMBER_INDEX = 'dining_tables_restaurant_id_number_key';

const notFound = () =>
  new DomainError(
    HttpStatus.NOT_FOUND,
    'DINING_TABLE_NOT_FOUND',
    'Mesa não encontrada',
  );

const numberInUse = () =>
  new DomainError(
    HttpStatus.CONFLICT,
    'DINING_TABLE_NUMBER_IN_USE',
    'Já existe uma mesa com esse número',
  );

@Injectable()
export class DiningTablesService {
  constructor(private readonly prisma: PrismaService) {}

  async listStatus(
    restaurantId: string,
    includeInactive = false,
  ): Promise<DiningTableStatus[]> {
    const [tables, openTabs] = await Promise.all([
      this.prisma.diningTable.findMany({
        where: { restaurantId, ...(includeInactive ? {} : { isActive: true }) },
        select: { id: true, number: true, isActive: true },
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
        isActive: table.isActive,
        openTabCount: acc?.count ?? 0,
        openSince: acc?.since?.toISOString() ?? null,
        openSubtotalCents: acc?.subtotal ?? 0,
      };
    });
  }

  async create(
    restaurantId: string,
    input: CreateDiningTableRequest,
  ): Promise<DiningTableStatus> {
    try {
      const table = await this.prisma.diningTable.create({
        data: { restaurantId, number: input.number },
        select: { id: true },
      });
      return await this.getStatus(restaurantId, table.id);
    } catch (error) {
      if (uniqueViolationConstraint(error) === NUMBER_INDEX) {
        throw numberInUse();
      }
      throw error;
    }
  }

  async update(
    restaurantId: string,
    id: string,
    input: UpdateDiningTableRequest,
  ): Promise<DiningTableStatus> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await this.lockTable(tx, restaurantId, id);
        if (input.isActive === false) {
          const openTabs = await tx.tab.count({
            where: { restaurantId, diningTableId: id, status: 'OPEN' },
          });
          if (openTabs > 0) {
            throw new DomainError(
              HttpStatus.CONFLICT,
              'DINING_TABLE_HAS_OPEN_TABS',
              'A mesa tem comanda aberta e não pode ser desativada',
            );
          }
        }
        await tx.diningTable.update({
          where: { id },
          data: { number: input.number, isActive: input.isActive },
        });
      });
    } catch (error) {
      if (uniqueViolationConstraint(error) === NUMBER_INDEX) {
        throw numberInUse();
      }
      throw error;
    }
    return this.getStatus(restaurantId, id);
  }

  /**
   * Trava a linha da mesa (`FOR UPDATE`) até o fim da transação. `POST /tabs`
   * lê a mesa com `FOR SHARE`, então abrir comanda e desativar a mesa nunca
   * correm juntos.
   */
  private async lockTable(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    id: string,
  ): Promise<void> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM dining_tables
      WHERE id = ${id}::uuid AND restaurant_id = ${restaurantId}::uuid
      FOR UPDATE`;
    if (rows.length === 0) throw notFound();
  }

  private async getStatus(
    restaurantId: string,
    id: string,
  ): Promise<DiningTableStatus> {
    const all = await this.listStatus(restaurantId, true);
    const table = all.find((t) => t.id === id);
    if (!table) throw notFound();
    return table;
  }
}
