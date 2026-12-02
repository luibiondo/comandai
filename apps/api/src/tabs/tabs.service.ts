import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { DomainError } from '../common/domain-error.js';
import { uniqueViolationConstraint } from '../common/prisma-errors.js';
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
import { computeTotals, subtotalCents } from './tab-totals.js';
import type {
  CloseTabRequest,
  ListTabsQuery,
  OpenTabRequest,
  TabDetail,
  TabPage,
  UpdateTabRequest,
} from './tabs.schemas.js';

/** Índice único parcial: um único número por restaurante entre as comandas OPEN. */
const OPEN_NUMBER_INDEX = 'tabs_restaurant_id_number_open_key';
const TAB_PRIMARY_KEY = 'tabs_pkey';

/** Novas tentativas ao escolher o número automaticamente (corrida com outra abertura). */
const MAX_AUTO_NUMBER_RETRIES = 3;

const numberInUseError = () =>
  new DomainError(
    HttpStatus.CONFLICT,
    'TAB_NUMBER_IN_USE',
    'Já existe uma comanda aberta com este número',
  );

@Injectable()
export class TabsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * OPEN: todas, por número, sem paginação. Histórico (CLOSED/CANCELED): por id
   * decrescente (UUID v7: mais recentes primeiro), paginado por cursor.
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
      return this.findOne(user, id);
    }
  }

  /** Troca mesa, número e/ou nome do cliente de uma comanda aberta. */
  async update(
    user: AuthUser,
    id: string,
    input: UpdateTabRequest,
  ): Promise<TabDetail> {
    const { restaurantId } = user;
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockOpenTab(tx, restaurantId, id);
        if (input.diningTableId) {
          await this.assertActiveDiningTable(
            tx,
            restaurantId,
            input.diningTableId,
          );
        }
        await tx.tab.update({
          where: { id },
          data: {
            number: input.number,
            diningTableId: input.diningTableId,
            customerName: input.customerName,
          },
        });
      });
    } catch (error) {
      if (uniqueViolationConstraint(error) === OPEN_NUMBER_INDEX) {
        throw numberInUseError();
      }
      throw error;
    }
    return this.findOne(user, id);
  }

  /**
   * Fecha a comanda e congela os totais (D4): depois disso, nem a taxa do
   * restaurante nem os itens mudam o valor. Já fechada: devolve o estado atual
   * sem recalcular (reenvio, A.2).
   */
  async close(
    user: AuthUser,
    id: string,
    input: CloseTabRequest,
  ): Promise<TabDetail> {
    const { restaurantId } = user;
    if (await this.isClosed(restaurantId, id)) return this.findOne(user, id);

    try {
      await this.freeze(user, id, input);
    } catch (error) {
      // Fechamento simultâneo: o outro fechou enquanto este esperava a trava.
      if (
        error instanceof DomainError &&
        error.code === 'TAB_NOT_OPEN' &&
        (await this.isClosed(restaurantId, id))
      ) {
        return this.findOne(user, id);
      }
      throw error;
    }
    return this.findOne(user, id);
  }

  /** Trava a comanda aberta, calcula e grava os totais congelados. */
  private async freeze(
    user: AuthUser,
    id: string,
    input: CloseTabRequest,
  ): Promise<void> {
    const { restaurantId } = user;
    await this.prisma.$transaction(async (tx) => {
      // Lançamentos e cancelamentos de item pegam a mesma trava: os itens lidos
      // abaixo incluem tudo o que foi gravado antes, e nada entra depois.
      await lockOpenTab(tx, restaurantId, id);
      const items = await tx.tabItem.findMany({
        where: { tabId: id, restaurantId, canceledAt: null },
        select: { quantity: true, unitPriceCents: true, canceledAt: true },
      });
      if (items.length === 0) {
        throw new DomainError(
          HttpStatus.CONFLICT,
          'TAB_EMPTY',
          'A comanda não tem itens ativos; cancele a comanda em vez de fechar',
        );
      }
      const { serviceFeePercent } = await tx.restaurant.findUniqueOrThrow({
        where: { id: restaurantId },
        select: { serviceFeePercent: true },
      });
      const totals = computeTotals(
        subtotalCents(items),
        serviceFeePercent,
        input.includeServiceFee,
      );
      await tx.tab.update({
        where: { id, restaurantId },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
          closedById: user.id,
          ...totals,
        },
      });
    });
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

  private async isClosed(restaurantId: string, id: string): Promise<boolean> {
    const tab = await this.prisma.tab.findFirst({
      where: { id, restaurantId },
      select: { status: true },
    });
    return tab?.status === 'CLOSED';
  }

  private async assertActiveDiningTable(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    diningTableId: string,
  ): Promise<void> {
    const table = await tx.diningTable.findFirst({
      where: { id: diningTableId, restaurantId, isActive: true },
      select: { id: true },
    });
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
