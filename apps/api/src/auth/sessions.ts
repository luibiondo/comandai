import type { Prisma } from '../generated/prisma/client.js';

/**
 * Revoga todas as sessões do usuário: incrementa `sessionVersion` (o que mata os
 * access tokens já emitidos, que carregam a versão antiga) e revoga os refresh
 * tokens ainda válidos. Chame dentro da mesma transação que muda a senha ou
 * desativa o usuário.
 *
 * A ordem importa: o UPDATE no usuário vem primeiro e trava a linha. Um refresh
 * em andamento segura a mesma linha com `FOR SHARE` (`lockUserSession`), então
 * ou ele termina antes (e o UPDATE dos tokens abaixo, que começa depois, enxerga
 * o token novo e o revoga) ou espera esta transação e encontra o token revogado.
 */
export async function revokeAllSessions(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
    select: { id: true },
  });
  await tx.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export interface UserSessionState {
  sessionVersion: number;
  isActive: boolean;
}

/**
 * Trava a linha do usuário em modo compartilhado (`FOR SHARE`) até o fim da
 * transação e devolve a versão de sessão atual. Use antes de emitir tokens:
 * serializa com `revokeAllSessions`. `null` se o usuário não existe.
 */
export async function lockUserSession(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<UserSessionState | null> {
  const rows = await tx.$queryRaw<
    { session_version: number; is_active: boolean }[]
  >`SELECT session_version, is_active FROM users WHERE id = ${userId}::uuid FOR SHARE`;
  const row = rows[0];
  return row
    ? { sessionVersion: row.session_version, isActive: row.is_active }
    : null;
}
