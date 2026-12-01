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
   * Lança o pedido (lote) na comanda aberta: tudo ou nada, numa transação.
   * O preço é o do cardápio agora; itens com `id` já lançado nesta comanda são
   * ignorados (reenvio, D6).
   */
  async add(
    user: AuthUser,
    tabId: string,
    input: AddTabItemsRequest,
  ): Promise<TabDetail> {
    const { restaurantId } = user;
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockOpenTab(tx, restaurantId, tabId);
        const priced = await this.priceItems(tx, restaurantId, input.items);
        const items = await this.withoutReplays(tx, tabId, priced);
        if (items.length === 0) return;
        const start = await this.firstCreatedAt(tx, restaurantId, tabId);
        await tx.tabItem.createMany({
          data: items.map((item, index) => ({
            id: item.id,
            restaurantId,
            tabId,
            productId: item.productId,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
            notes: item.notes,
            createdById: user.id,
            createdAt: new Date(start + index),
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

  /**
   * Tira do lote os itens já lançados nesta comanda (reenvio). Id de item de
   * outra comanda: `ID_CONFLICT`. A busca não filtra por `restaurantId` porque o
   * id é único no banco todo (e um id de outro restaurante também é conflito).
   */
  private async withoutReplays(
    tx: Prisma.TransactionClient,
    tabId: string,
    items: PricedItem[],
  ): Promise<PricedItem[]> {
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
   * `createdAt` (em ms) do primeiro item do lote. A ordem dos itens é por
   * `createdAt` e depois `id`, mas o lote todo cairia no mesmo milissegundo e o
   * `id` vindo do app é aleatório dentro dele. Por isso cada item ganha +1 ms, a
   * partir de depois do último item da comanda: a ordem do pedido se mantém
   * mesmo entre lotes seguidos ou com relógios diferentes entre servidores.
   * Roda com a comanda travada, então o último item não muda até o commit.
   */
  private async firstCreatedAt(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    tabId: string,
  ): Promise<number> {
    const { _max } = await tx.tabItem.aggregate({
      where: { tabId, restaurantId },
      _max: { createdAt: true },
    });
    const afterLast = (_max.createdAt?.getTime() ?? 0) + 1;
    return Math.max(Date.now(), afterLast);
  }
}
