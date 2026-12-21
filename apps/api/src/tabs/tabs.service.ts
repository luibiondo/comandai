import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { DomainError } from '../common/domain-error.js';
import { uniqueViolationConstraint } from '../common/prisma-errors.js';
import { TabEventsPublisher } from '../events/tab-events.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  tabDetailInclude,
  tabSummaryInclude,
  toTabDetail,
  toTabSummary,
} from './tab-mapper.js';
import { lockOpenTab } from './tab-lock.js';
import { lowestFreeNumber } from './tab-numbers.js';
import type {
  ListTabsQuery,
  OpenTabRequest,
  TabDetail,
  TabPage,
  UpdateTabRequest,
} from './tabs.schemas.js';

/** Índice único parcial: um único número por restaurante entre as comandas OPEN. */
export const OPEN_NUMBER_INDEX = 'tabs_restaurant_id_number_open_key';
const TAB_PRIMARY_KEY = 'tabs_pkey';

/** Novas tentativas ao escolher o número automaticamente (corrida com outra abertura). */
const MAX_AUTO_NUMBER_RETRIES = 3;

export const numberInUseError = () =>
  new DomainError(
    HttpStatus.CONFLICT,
    'TAB_NUMBER_IN_USE',
    'Já existe uma comanda aberta com este número',
  );

@Injectable()
export class TabsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: TabEventsPublisher,
  ) {}

  /**
   * OPEN: todas, por número, sem paginação. Histórico (CLOSED/CANCELED): por id
   * decrescente (UUID v7: mais recentes primeiro), paginado por cursor e
   * opcionalmente filtrado pelo período de encerramento (`closedAt`).
   */
  async list(user: AuthUser, query: ListTabsQuery): Promise<TabPage> {
    const { restaurantId } = user;
    const isOpen = query.status === 'OPEN';
    const where: Prisma.TabWhereInput = {
      restaurantId,
      status: query.status,
      diningTableId: query.diningTableId,
      number: query.number,
      ...(!isOpen && query.cursor ? { id: { lt: query.cursor } } : {}),
      // `closedFrom ≤ closedAt < closedTo`; o schema recusa as datas com OPEN.
      ...(query.closedFrom || query.closedTo
        ? {
            closedAt: {
              gte: query.closedFrom ? new Date(query.closedFrom) : undefined,
              lt: query.closedTo ? new Date(query.closedTo) : undefined,
            },
          }
        : {}),
    };
    const [restaurant, rows] = await Promise.all([
      this.prisma.restaurant.findUniqueOrThrow({
        where: { id: restaurantId },
        select: { serviceFeePercent: true },
      }),
      this.prisma.tab.findMany({
        where,
        include: tabSummaryInclude,
        orderBy: isOpen ? { number: 'asc' } : { id: 'desc' },
        take: isOpen ? undefined : query.limit + 1,
      }),
    ]);
    const page = isOpen ? rows : rows.slice(0, query.limit);
    const hasMore = !isOpen && rows.length > query.limit;
    return {
      items: page.map((tab) => toTabSummary(tab, restaurant.serviceFeePercent)),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }

  async findOne(user: AuthUser, id: string): Promise<TabDetail> {
    const tab = await this.prisma.tab.findFirst({
      where: { id, restaurantId: user.restaurantId },
      include: tabDetailInclude,
    });
    if (!tab) {
      throw new DomainError(
        HttpStatus.NOT_FOUND,
        'TAB_NOT_FOUND',
        'Comanda não encontrada',
      );
    }
    return toTabDetail(tab, tab.restaurant.serviceFeePercent);
  }

  /**
   * Abre a comanda. Reenviar com o mesmo `id` devolve a comanda já criada (D6).
   * Cada tentativa é uma transação nova: no Postgres, um erro aborta a transação.
   */
  async open(user: AuthUser, input: OpenTabRequest): Promise<TabDetail> {
    if (input.id) {
      const existing = await this.findReplay(user, input.id);
      if (existing) return existing;
    }

    for (let retries = 0; ; retries++) {
      let id: string;
      try {
        id = await this.prisma.$transaction((tx) =>
          this.insert(tx, user, input),
        );
      } catch (error) {
        const constraint = uniqueViolationConstraint(error);
        if (
          constraint !== TAB_PRIMARY_KEY &&
          constraint !== OPEN_NUMBER_INDEX
        ) {
          throw error;
        }
        // Reenvio concorrente: a outra requisição com o mesmo id gravou primeiro
        // (o Postgres pode acusar a PK ou o número, conforme o índice checado antes).
        if (input.id) {
          const existing = await this.findReplay(user, input.id);
          if (existing) return existing;
        }
        if (constraint === TAB_PRIMARY_KEY) throw error;
        // Número automático disputado com outra abertura: escolhe de novo.
        if (input.number === undefined && retries < MAX_AUTO_NUMBER_RETRIES) {
          continue;
        }
        throw numberInUseError();
      }
      this.events.publish(user.restaurantId, 'tab.opened', id);
      return this.findOne(user, id);
    }
  }

  /**
   * Troca mesa, número e/ou nome do cliente de uma comanda aberta.
   * Reenvio que não muda nada devolve 200 sem gravar e sem emitir `tab.updated`.
   */
  async update(
    user: AuthUser,
    id: string,
    input: UpdateTabRequest,
  ): Promise<TabDetail> {
    const { restaurantId } = user;
    let changed = false;
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockOpenTab(tx, restaurantId, id);
        const current = await tx.tab.findUniqueOrThrow({
          where: { id },
          select: { number: true, diningTableId: true, customerName: true },
        });
        const data: Prisma.TabUncheckedUpdateInput = {};
        if (input.number !== undefined && input.number !== current.number) {
          data.number = input.number;
        }
        if (
          input.diningTableId !== undefined &&
          input.diningTableId !== current.diningTableId
        ) {
          if (input.diningTableId) {
            await this.assertActiveDiningTable(
              tx,
              restaurantId,
              input.diningTableId,
            );
          }
          data.diningTableId = input.diningTableId;
        }
        if (
          input.customerName !== undefined &&
          input.customerName !== current.customerName
        ) {
          data.customerName = input.customerName;
        }
        if (Object.keys(data).length === 0) return;
        await tx.tab.update({ where: { id }, data });
        changed = true;
      });
    } catch (error) {
      if (uniqueViolationConstraint(error) === OPEN_NUMBER_INDEX) {
        throw numberInUseError();
      }
      throw error;
    }
    if (changed) this.events.publish(restaurantId, 'tab.updated', id);
    return this.findOne(user, id);
  }

  /** Valida a mesa, escolhe o número e cria a comanda. Devolve o id. */
  private async insert(
    tx: Prisma.TransactionClient,
    user: AuthUser,
    input: OpenTabRequest,
  ): Promise<string> {
    const { restaurantId } = user;
    if (input.diningTableId) {
      await this.assertActiveDiningTable(tx, restaurantId, input.diningTableId);
    }
    const number =
      input.number ?? (await this.lowestFreeNumber(tx, restaurantId));
    const tab = await tx.tab.create({
      data: {
        id: input.id,
        restaurantId,
        number,
        diningTableId: input.diningTableId,
        customerName: input.customerName,
        openedById: user.id,
      },
      select: { id: true },
    });
    return tab.id;
  }

  private async assertActiveDiningTable(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    diningTableId: string,
  ): Promise<void> {
    // `FOR SHARE`: trava a mesa até o fim da transação, para a desativação
    // (`FOR UPDATE`) esperar esta abertura (e vice-versa) em vez de passar.
    const [table] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM dining_tables
      WHERE id = ${diningTableId}::uuid
        AND restaurant_id = ${restaurantId}::uuid
        AND is_active
      FOR SHARE`;
    if (!table) {
      throw new DomainError(
        HttpStatus.NOT_FOUND,
        'DINING_TABLE_NOT_FOUND',
        'Mesa não encontrada',
      );
    }
  }

  private async lowestFreeNumber(
    tx: Prisma.TransactionClient,
    restaurantId: string,
  ): Promise<number> {
    const open = await tx.tab.findMany({
      where: { restaurantId, status: 'OPEN' },
      select: { number: true },
    });
    return lowestFreeNumber(open.map((tab) => tab.number));
  }

  /**
   * Comanda com este `id` (reenvio da abertura). De outro restaurante: `ID_CONFLICT`.
   * É a única busca sem `restaurantId`: o id é único no banco todo.
   */
  private async findReplay(
    user: AuthUser,
    id: string,
  ): Promise<TabDetail | null> {
    const tab = await this.prisma.tab.findUnique({
      where: { id },
      select: { restaurantId: true },
    });
    if (!tab) return null;
    if (tab.restaurantId !== user.restaurantId) {
      throw new DomainError(
        HttpStatus.CONFLICT,
        'ID_CONFLICT',
        'Este id já pertence a outra comanda',
      );
    }
    return this.findOne(user, id);
  }
}
