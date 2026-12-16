import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { DomainError } from '../common/domain-error.js';
import type { Prisma } from '../generated/prisma/client.js';
import { UserRole } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockOpenTab } from './tab-lock.js';
import { computeTotals, subtotalCents } from './tab-totals.js';
import type {
  CancelRequest,
  CloseTabRequest,
  TabDetail,
} from './tabs.schemas.js';
import { TabsService } from './tabs.service.js';

type FinalStatus = 'CLOSED' | 'CANCELED';

/** Encerramento da comanda: fechar (congela os totais) ou cancelar (com motivo). */
@Injectable()
export class TabClosingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tabsService: TabsService,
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
   * Trava a comanda aberta e aplica `work` na mesma transação. Se a comanda já
   * estava no estado `target`, devolve-a sem mexer (reenvio ou corrida: o outro
   * pedido terminou enquanto este esperava a trava).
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
