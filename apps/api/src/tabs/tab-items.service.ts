import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { DomainError } from '../common/domain-error.js';
import { uniqueViolationConstraint } from '../common/prisma-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockOpenTab } from './tab-lock.js';
import type {
  AddTabItemsRequest,
  NewTabItem,
  TabDetail,
} from './tabs.schemas.js';
import { TabsService } from './tabs.service.js';

const ITEM_PRIMARY_KEY = 'tab_items_pkey';

type PricedItem = NewTabItem & { unitPriceCents: number };

const idConflictError = () =>
  new DomainError(
    HttpStatus.CONFLICT,
    'ID_CONFLICT',
    'Este id já pertence a um item de outra comanda',
  );

@Injectable()
export class TabItemsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tabsService: TabsService,
  ) {}

  /**
   * Lança o pedido (lote) na comanda aberta: tudo ou nada, numa transação, com
   * o preço atual do cardápio. Itens com `id` já lançado nesta comanda são
   * ignorados (reenvio, D6).
   */
  async add(
    user: AuthUser,
    tabId: string,
    input: AddTabItemsRequest,
  ): Promise<TabDetail> {
    if (await this.isReplay(user, tabId, input.items)) {
      return this.tabsService.findOne(user, tabId);
    }

    const { restaurantId } = user;
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockOpenTab(tx, restaurantId, tabId);
        const fresh = await this.withoutReplays(tx, tabId, input.items);
        // Reenvio simultâneo: a outra requisição lançou tudo enquanto esta esperava a trava.
        if (fresh.length === 0) return;
        const items = await this.priceItems(tx, restaurantId, fresh);
        // `seq` (a ordem de lançamento) segue a ordem das linhas do INSERT.
        await tx.tabItem.createMany({
          data: items.map((item) => ({
            id: item.id,
            restaurantId,
            tabId,
            productId: item.productId,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
            notes: item.notes,
            createdById: user.id,
          })),
        });
      });
    } catch (error) {
      // Corrida: outra comanda gravou o mesmo id depois da busca em `withoutReplays`.
      if (uniqueViolationConstraint(error) === ITEM_PRIMARY_KEY) {
        throw idConflictError();
      }
      throw error;
    }
    return this.tabsService.findOne(user, tabId);
  }

  /**
   * Reenvio puro: todos os itens têm `id` e todos já estão nesta comanda. Vale
   * mesmo que, desde o envio original, a comanda tenha fechado ou um produto
   * tenha saído do cardápio: o pedido já foi lançado.
   */
  private async isReplay(
    user: AuthUser,
    tabId: string,
    items: NewTabItem[],
  ): Promise<boolean> {
    const ids = items.flatMap((item) => (item.id ? [item.id] : []));
    if (ids.length < items.length) return false;
    // Os ids do lote não se repetem (`addTabItemsRequestSchema`).
    const launched = await this.prisma.tabItem.count({
      where: { id: { in: ids }, tabId, restaurantId: user.restaurantId },
    });
    return launched === ids.length;
  }

  /**
   * Tira do lote os itens já lançados nesta comanda (reenvio). Id de item de
   * outra comanda: `ID_CONFLICT`. A busca não filtra por `restaurantId` porque o
   * id é único no banco todo (e um id de outro restaurante também é conflito).
   */
  private async withoutReplays(
    tx: Prisma.TransactionClient,
    tabId: string,
    items: NewTabItem[],
  ): Promise<NewTabItem[]> {
    const ids = items.flatMap((item) => (item.id ? [item.id] : []));
    if (ids.length === 0) return items;
    const existing = await tx.tabItem.findMany({
      where: { id: { in: ids } },
      select: { id: true, tabId: true },
    });
    if (existing.some((item) => item.tabId !== tabId)) throw idConflictError();
    const launched = new Set(existing.map((item) => item.id));
    return items.filter((item) => !item.id || !launched.has(item.id));
  }

  /**
   * Copia o preço atual de cada produto para o item. Produto inexistente, inativo
   * ou de outro restaurante: 422 com todos os problemáticos do lote.
   */
  private async priceItems(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    items: NewTabItem[],
  ): Promise<PricedItem[]> {
    const products = await tx.product.findMany({
      where: {
        id: { in: items.map((item) => item.productId) },
        restaurantId,
        isActive: true,
      },
      select: { id: true, priceCents: true },
    });
    const prices = new Map(products.map((p) => [p.id, p.priceCents]));

    const priced: PricedItem[] = [];
    const unavailable = new Set<string>();
    for (const item of items) {
      const unitPriceCents = prices.get(item.productId);
      if (unitPriceCents === undefined) unavailable.add(item.productId);
      else priced.push({ ...item, unitPriceCents });
    }
    if (unavailable.size > 0) {
      throw new DomainError(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'PRODUCT_UNAVAILABLE',
        'Há produtos indisponíveis no pedido; atualize o cardápio',
        { productIds: [...unavailable] },
      );
    }
    return priced;
  }
}
