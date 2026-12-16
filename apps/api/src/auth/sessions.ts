import type { Prisma } from '../generated/prisma/client.js';

/**
 * Revoga todas as sessões (famílias de refresh token) ainda válidas do usuário.
 * Chame dentro da mesma transação que muda a senha ou desativa o usuário, para
 * nenhum refresh token antigo sobreviver à mudança.
 */
export async function revokeAllSessions(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
