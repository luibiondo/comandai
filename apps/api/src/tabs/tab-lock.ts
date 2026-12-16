import { HttpStatus } from '@nestjs/common';
import { DomainError } from '../common/domain-error.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { TabStatus } from '../generated/prisma/enums.js';

/**
 * Trava a comanda aberta até o fim da transação `tx`.
 *
 * O `UPDATE` só pega a linha se ela ainda estiver `OPEN`, e a trava fica com a
 * transação: outra operação na mesma comanda espera o commit e então reavalia o
 * `status` (quem chega depois de um fechamento recebe `TAB_NOT_OPEN`).
 */
export async function lockOpenTab(
  tx: Prisma.TransactionClient,
  restaurantId: string,
  tabId: string,
): Promise<void> {
  const { count } = await tx.tab.updateMany({
    where: { id: tabId, restaurantId, status: 'OPEN' },
    data: { updatedAt: new Date() },
  });
  if (count > 0) return;

  const tab = await tx.tab.findFirst({
    where: { id: tabId, restaurantId },
    select: { id: true },
  });
  if (!tab) {
    throw new DomainError(
      HttpStatus.NOT_FOUND,
      'TAB_NOT_FOUND',
      'Comanda não encontrada',
    );
  }
  throw new DomainError(
    HttpStatus.CONFLICT,
    'TAB_NOT_OPEN',
    'A comanda não está aberta',
  );
}

/**
 * Trava a comanda em qualquer status até o fim da transação `tx` e devolve o
 * status lido já com a trava (para reabrir uma comanda fechada, onde
 * `lockOpenTab` não serve). Outra escrita na mesma comanda espera o commit.
 */
export async function lockTab(
  tx: Prisma.TransactionClient,
  restaurantId: string,
  tabId: string,
): Promise<TabStatus> {
  const [tab] = await tx.$queryRaw<{ status: TabStatus }[]>`
    SELECT status FROM tabs
    WHERE id = ${tabId}::uuid
      AND restaurant_id = ${restaurantId}::uuid
    FOR UPDATE`;
  if (!tab) {
    throw new DomainError(
      HttpStatus.NOT_FOUND,
      'TAB_NOT_FOUND',
      'Comanda não encontrada',
    );
  }
  return tab.status;
}
