import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { DomainError } from '../common/domain-error.js';
import { uniqueViolationConstraint } from '../common/prisma-errors.js';
import { TabEventsPublisher } from '../events/tab-events.js';
import type { Prisma } from '../generated/prisma/client.js';
import { UserRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockOpenTab, lockTab } from './tab-lock.js';
import { computeTotals, subtotalCents } from './tab-totals.js';
import type {
  CancelRequest,
  CloseTabRequest,
  ReopenTabRequest,
  TabDetail,
} from './tabs.schemas.js';
import {
  numberInUseError,
  OPEN_NUMBER_INDEX,
  TabsService,
} from './tabs.service.js';

type FinalStatus = 'CLOSED' | 'CANCELED';

/**
 * Encerramento da comanda: fechar (congela os totais), cancelar (com motivo) ou
 * reabrir uma fechada (D14).
 */
@Injectable()
export class TabClosingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tabsService: TabsService,
    private readonly events: TabEventsPublisher,
  ) {}

  /**
   * Fecha a comanda e congela os totais (D4): depois disso, nem a taxa do
   * restaurante nem os itens mudam o valor. Já fechada: devolve o estado atual
   * sem recalcular (reenvio, A.2).
   */
  close(
    user: AuthUser,
    id: string,
    input: CloseTabRequest,
  ): Promise<TabDetail> {
    return this.finish(user, id, 'CLOSED', (tx) =>
      this.freeze(tx, user, id, input),
    );
  }

  /**
   * Cancela a comanda (D3): o garçom só cancela se não houver item ativo; o
   * ADMIN sempre pode. Já cancelada: devolve o estado atual (reenvio, A.2).
   * O número fica livre, pois o índice único só cobre comandas OPEN.
   */
  cancel(user: AuthUser, id: string, input: CancelRequest): Promise<TabDetail> {
    return this.finish(user, id, 'CANCELED', async (tx) => {
      const { restaurantId } = user;
      if (user.role !== UserRole.ADMIN) {
        const activeItems = await tx.tabItem.count({
          where: { tabId: id, restaurantId, canceledAt: null },
        });
        if (activeItems > 0) {
          throw new DomainError(
            HttpStatus.FORBIDDEN,
            'TAB_HAS_ITEMS',
            'Só o administrador cancela uma comanda com itens ativos',
          );
        }
      }
      await tx.tab.update({
        where: { id, restaurantId },
        data: {
          status: 'CANCELED',
          closedAt: new Date(),
          closedById: user.id,
          cancelReason: input.reason,
        },
      });
    });
  }

  /**
   * Reabre a comanda fechada (D14, só ADMIN, checado na rota): volta para OPEN,
   * apaga o fechamento e os totais congelados (a pré-conta volta a ser calculada
   * na hora, com a taxa atual) e registra quem reabriu, quando e por quê.
   * Já aberta: devolve o estado atual sem mudar nada (reenvio ou corrida).
   * Cancelada não reabre. Se outra comanda aberta já usa o número, o índice
   * único parcial recusa (`TAB_NUMBER_IN_USE`). Se a mesa foi desativada, a
   * comanda volta sem mesa (D11: mesa inativa não tem comanda aberta).
   */
  async reopen(
    user: AuthUser,
    id: string,
    input: ReopenTabRequest,
  ): Promise<TabDetail> {
    const { restaurantId } = user;
    let reopened: boolean;
    try {
      reopened = await this.prisma.$transaction(async (tx) => {
        const status = await lockTab(tx, restaurantId, id);
        if (status === 'OPEN') return false;
        if (status === 'CANCELED') {
          throw new DomainError(
            HttpStatus.CONFLICT,
            'TAB_NOT_CLOSED',
            'Só uma comanda fechada pode ser reaberta',
          );
        }
        await tx.tab.update({
          where: { id, restaurantId },
          data: {
            diningTableId: await this.activeTableOf(tx, restaurantId, id),
            status: 'OPEN',
            closedAt: null,
            closedById: null,
            subtotalCents: null,
            serviceFeeCents: null,
            totalCents: null,
            reopenedAt: new Date(),
            reopenedById: user.id,
            reopenReason: input.reason,
          },
        });
        return true;
      });
    } catch (error) {
      if (uniqueViolationConstraint(error) === OPEN_NUMBER_INDEX) {
        throw numberInUseError();
      }
      throw error;
    }
    if (reopened) this.events.publish(restaurantId, 'tab.reopened', id);
    return this.tabsService.findOne(user, id);
  }

  /**
   * Mesa da comanda (já travada) se ainda estiver ativa; senão `null`. A mesa
   * fica travada `FOR SHARE` até o commit, como na abertura: a desativação
   * (`FOR UPDATE`) espera esta reabertura e vê a comanda aberta, ou esta espera
   * a desativação e reabre sem mesa. Ordem das travas: comanda → mesa.
   */
  private async activeTableOf(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    tabId: string,
  ): Promise<string | null> {
    const { diningTableId } = await tx.tab.findUniqueOrThrow({
      where: { id: tabId, restaurantId },
      select: { diningTableId: true },
    });
    if (!diningTableId) return null;
    const [table] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM dining_tables
      WHERE id = ${diningTableId}::uuid
        AND restaurant_id = ${restaurantId}::uuid
        AND is_active
      FOR SHARE`;
    return table ? table.id : null;
  }

  /**
   * Trava a comanda aberta e aplica `work` na mesma transação. Se a comanda já
   * estava no estado `target`, devolve-a sem mexer (reenvio ou corrida: o outro
   * pedido terminou enquanto este esperava a trava). Só publica o evento
   * quando a transação desta chamada encerrou a comanda.
   */
  private async finish(
    user: AuthUser,
    id: string,
    target: FinalStatus,
    work: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<TabDetail> {
    const { restaurantId } = user;
    if (await this.hasStatus(restaurantId, id, target)) {
      return this.tabsService.findOne(user, id);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await lockOpenTab(tx, restaurantId, id);
        await work(tx);
      });
    } catch (error) {
      if (
        error instanceof DomainError &&
        error.code === 'TAB_NOT_OPEN' &&
        (await this.hasStatus(restaurantId, id, target))
      ) {
        return this.tabsService.findOne(user, id);
      }
      throw error;
    }
    this.events.publish(
      restaurantId,
      target === 'CLOSED' ? 'tab.closed' : 'tab.canceled',
      id,
    );
    return this.tabsService.findOne(user, id);
  }

  /** Calcula e grava os totais congelados (a comanda já está travada). */
  private async freeze(
    tx: Prisma.TransactionClient,
    user: AuthUser,
    id: string,
    input: CloseTabRequest,
  ): Promise<void> {
    const { restaurantId } = user;
    // Lançamentos e cancelamentos de item pegam a mesma trava: os itens lidos
    // abaixo incluem tudo o que foi gravado antes, e nada entra depois.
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
  }

  private async hasStatus(
    restaurantId: string,
    id: string,
    status: FinalStatus,
  ): Promise<boolean> {
    const tab = await this.prisma.tab.findFirst({
      where: { id, restaurantId },
      select: { status: true },
    });
    return tab?.status === status;
  }
}
