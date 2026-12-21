import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';

const REVOKED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Limpeza diária (D19) dos refresh tokens que não servem mais: expirados e
 * revogados há mais de 7 dias. Os revogados recentes ficam, porque a detecção
 * de reuso de token precisa deles.
 */
@Injectable()
export class RefreshTokenCleanup {
  private readonly logger = new Logger(RefreshTokenCleanup.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Apaga os tokens descartáveis e devolve quantos foram apagados. */
  async run(now = new Date()): Promise<number> {
    const { count } = await this.prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { lt: new Date(now.getTime() - REVOKED_RETENTION_MS) } },
        ],
      },
    });
    return count;
  }

  // Todo dia às 03:00 no horário de Brasília (movimento baixo nos restaurantes).
  @Cron('0 3 * * *', { timeZone: 'America/Sao_Paulo' })
  async handleCron(): Promise<void> {
    const count = await this.run();
    this.logger.log(`Refresh tokens apagados: ${count}`);
  }
}
