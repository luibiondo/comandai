import { HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { DomainError } from '../common/domain-error.js';
import type { Env } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toAuthUser, type JwtPayload } from './auth-user.js';
import type {
  LoginResponse,
  SignupRequest,
  TokenResponse,
} from './auth.schemas.js';
import {
  getDummyHash,
  hashPassword,
  normalizeEmail,
  verifyPassword,
} from './password.js';
import {
  generateRefreshToken,
  hashRefreshToken,
  REFRESH_TOKEN_REUSE_GRACE_MS,
} from './refresh-token.js';
import { UserRole } from '../generated/prisma/enums.js';
import { lockUserSession, revokeAllSessions } from './sessions.js';

const INVALID_SESSION = 'Sessão inválida ou expirada; faça login novamente';

const invalidCurrentPassword = () =>
  new DomainError(
    HttpStatus.BAD_REQUEST,
    'INVALID_CURRENT_PASSWORD',
    'Senha atual incorreta',
  );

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

    // expectedVersion: se as sessões foram revogadas (senha trocada, usuário desativado)
    // entre a conferência da senha e a emissão, não abre sessão com a senha antiga.
    const tokens = await this.issueSession(user.id, {
      expectedVersion: user.sessionVersion,
    });
    return { ...tokens, user: toAuthUser(user) };
  }

  /**
   * Cadastro de restaurante (D18): cria o restaurante e o primeiro ADMIN e já abre a
   * sessão, tudo na mesma transação. E-mail repetido → 409 EMAIL_IN_USE.
   */
  async signup(input: SignupRequest): Promise<LoginResponse> {
    // scrypt é lento: faz antes de abrir a transação para não segurá-la.
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const restaurant = await tx.restaurant.create({
          data: { name: input.restaurantName },
        });
        const user = await tx.user.create({
          data: {
            restaurantId: restaurant.id,
            name: input.name,
            email: normalizeEmail(input.email),
            passwordHash,
            role: UserRole.ADMIN,
          },
        });
        const tokens = await this.issueSession(user.id, { tx });
        return { ...tokens, user: toAuthUser(user) };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainError(
          HttpStatus.CONFLICT,
          'EMAIL_IN_USE',
          'Já existe um usuário com este e-mail',
        );
      }
      throw error;
    }
  }

  /**
   * Abre uma sessão nova: uma família nova de refresh tokens (uma "sessão" por
   * dispositivo) e o primeiro par de tokens dela, com o access token na versão de
   * sessão atual do usuário. Trava a linha do usuário (`FOR SHARE`) para serializar
   * com `revokeAllSessions`. Passe `tx` para emitir dentro de uma transação
   * existente e `expectedVersion` para recusar (401) se as sessões do usuário foram
   * revogadas depois dessa versão.
   */
  issueSession(
    userId: string,
    options: {
      tx?: Prisma.TransactionClient;
      expectedVersion?: number;
    } = {},
  ): Promise<TokenResponse> {
    const issue = async (tx: Prisma.TransactionClient) => {
      const state = await lockUserSession(tx, userId);
      if (
        !state?.isActive ||
        (options.expectedVersion !== undefined &&
          state.sessionVersion !== options.expectedVersion)
      ) {
        throw new UnauthorizedException(INVALID_SESSION);
      }
      return this.issueTokens(userId, randomUUID(), tx, state.sessionVersion);
    };
    return options.tx ? issue(options.tx) : this.prisma.$transaction(issue);
  }

  /**
   * Troca a senha de quem está logado (D13). Confere a senha atual, grava a nova,
   * encerra todas as sessões do usuário e abre uma nova para o aparelho atual,
   * tudo na mesma transação.
   */
  async changeOwnPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<TokenResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      throw invalidCurrentPassword();
    }
    const passwordHash = await hashPassword(newPassword);

    return this.prisma.$transaction(async (tx) => {
      // Condicional no hash lido: se a senha mudou no meio do caminho (outra troca
      // em paralelo ou reset pelo ADMIN), a senha atual informada já não vale.
      const { count } = await tx.user.updateMany({
        where: { id: userId, passwordHash: user.passwordHash },
        data: { passwordHash },
      });
      if (count !== 1) throw invalidCurrentPassword();
      await revokeAllSessions(tx, userId);
      return this.issueSession(userId, { tx });
    });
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
      // Trava o usuário antes de mexer no token: serializa com revokeAllSessions
      // (desativar, trocar ou redefinir senha). Se a revogação vier depois, ela espera
      // este commit e revoga o token emitido aqui; se vier antes, o token já está
      // revogado e o UPDATE condicional abaixo não acha nada.
      const state = await lockUserSession(tx, stored.userId);
      if (!state?.isActive) throw new UnauthorizedException(INVALID_SESSION);

      // Condicional em revokedAt: se a sessão foi revogada no meio do caminho (logout ou
      // reuso detectado em paralelo), não emite token novo. Guarda o horário do primeiro uso.
      const { count } = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { usedAt: stored.usedAt ?? now },
      });
      if (count !== 1) throw new UnauthorizedException(INVALID_SESSION);

      return this.issueTokens(
        stored.userId,
        stored.familyId,
        tx,
        state.sessionVersion,
      );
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
    sessionVersion: number,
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

    const payload: JwtPayload = { sub: userId, ver: sessionVersion };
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
