import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import type { Env } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toAuthUser, type JwtPayload } from './auth-user.js';
import type { LoginResponse, TokenResponse } from './auth.schemas.js';
import { getDummyHash, normalizeEmail, verifyPassword } from './password.js';
import {
  generateRefreshToken,
  hashRefreshToken,
  REFRESH_TOKEN_REUSE_GRACE_MS,
} from './refresh-token.js';

const INVALID_SESSION = 'Sessão inválida ou expirada; faça login novamente';

@Injectable()
export class AuthService {
  private readonly accessTokenTtl: number;
  private readonly refreshTokenTtl: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    config: ConfigService<Env, true>,
  ) {
    this.accessTokenTtl = config.get('ACCESS_TOKEN_EXPIRES_IN', {
      infer: true,
    });
    this.refreshTokenTtl = config.get('REFRESH_TOKEN_EXPIRES_IN', {
      infer: true,
    });
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });

    // O scrypt roda mesmo quando o e-mail não existe, para o tempo de resposta não denunciar
    // quais e-mails estão cadastrados. Todas as falhas devolvem a mesma mensagem.
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? (await getDummyHash()),
    );
    if (!user || !passwordMatches || !user.isActive) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    // Cada login abre uma família nova de refresh tokens (uma "sessão" por dispositivo).
    const tokens = await this.issueTokens(user.id, randomUUID(), this.prisma);
    return { ...tokens, user: toAuthUser(user) };
  }

  /**
   * Troca um refresh token válido por um par novo (rotação).
   * Reapresentar um token já trocado:
   * - até 30s depois do primeiro uso: retry legítimo (resposta perdida, requisições em paralelo),
   *   devolve outro par novo na mesma sessão;
   * - depois disso: tratado como token vazado, e a sessão (família) inteira é revogada.
   */
  async refresh(refreshToken: string): Promise<TokenResponse> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
      include: { user: { select: { isActive: true } } },
    });
    if (!stored) throw new UnauthorizedException(INVALID_SESSION);

    const now = new Date();
    if (stored.revokedAt || stored.expiresAt <= now || !stored.user.isActive) {
      throw new UnauthorizedException(INVALID_SESSION);
    }
    if (
      stored.usedAt &&
      now.getTime() - stored.usedAt.getTime() > REFRESH_TOKEN_REUSE_GRACE_MS
    ) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException(INVALID_SESSION);
    }

    return this.prisma.$transaction(async (tx) => {
      // Condicional em revokedAt: se a sessão foi revogada no meio do caminho (logout ou
      // reuso detectado em paralelo), não emite token novo. Guarda o horário do primeiro uso.
      const { count } = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { usedAt: stored.usedAt ?? now },
      });
      if (count !== 1) throw new UnauthorizedException(INVALID_SESSION);

      return this.issueTokens(stored.userId, stored.familyId, tx);
    });
  }

  /** Encerra a sessão do token informado. Idempotente: token desconhecido não é erro. */
  async logout(refreshToken: string): Promise<void> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(refreshToken) },
    });
    if (stored) await this.revokeFamily(stored.familyId);
  }

  private async issueTokens(
    userId: string,
    familyId: string,
    db: Prisma.TransactionClient,
  ): Promise<TokenResponse> {
    const refreshToken = generateRefreshToken();
    await db.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + this.refreshTokenTtl * 1000),
      },
    });

    const payload: JwtPayload = { sub: userId };
    return {
      accessToken: await this.jwt.signAsync(payload),
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.accessTokenTtl,
    };
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
