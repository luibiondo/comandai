import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { hashPassword } from './password.js';
import {
  hashRefreshToken,
  REFRESH_TOKEN_REUSE_GRACE_MS,
} from './refresh-token.js';
import type { Env } from '../config/env.js';
import type { PrismaService } from '../prisma/prisma.service.js';

const SECRET = 's'.repeat(32);
const ACCESS_TTL = 900;
const REFRESH_TTL = 30 * 24 * 3600;

describe('AuthService', () => {
  let passwordHash: string;
  const userFindUnique = vi.fn();
  const tokenFindUnique = vi.fn();
  const tokenCreate = vi.fn();
  const tokenUpdateMany = vi.fn();
  // lockUserSession (SELECT ... FOR SHARE): versão de sessão e status do usuário.
  const queryRaw = vi.fn();
  const prisma = {
    $queryRaw: queryRaw,
    user: { findUnique: userFindUnique },
    refreshToken: {
      findUnique: tokenFindUnique,
      create: tokenCreate,
      updateMany: tokenUpdateMany,
    },
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
  } as unknown as PrismaService;
  const config = {
    get: (key: string) =>
      ({
        ACCESS_TOKEN_EXPIRES_IN: ACCESS_TTL,
        REFRESH_TOKEN_EXPIRES_IN: REFRESH_TTL,
      })[key],
  } as unknown as ConfigService<Env, true>;
  const jwt = new JwtService({ secret: SECRET });
  const service = new AuthService(prisma, jwt, config);

  const user = () => ({
    id: '019a0000-0000-7000-8000-000000000001',
    restaurantId: '019a0000-0000-7000-8000-000000000002',
    name: 'Ana',
    email: 'ana@exemplo.com',
    role: 'EMPLOYEE' as const,
    isActive: true,
    sessionVersion: 3,
    passwordHash,
  });

  const storedToken = (overrides: object = {}) => ({
    id: '019a0000-0000-7000-8000-0000000000aa',
    userId: user().id,
    familyId: '019a0000-0000-7000-8000-0000000000ff',
    tokenHash: hashRefreshToken('token-atual'),
    expiresAt: new Date(Date.now() + 60_000),
    usedAt: null,
    revokedAt: null,
    user: { isActive: true },
    ...overrides,
  });

  beforeAll(async () => {
    passwordHash = await hashPassword('senha-correta');
  });

  beforeEach(() => {
    vi.resetAllMocks();
    tokenCreate.mockResolvedValue({});
    tokenUpdateMany.mockResolvedValue({ count: 1 });
    queryRaw.mockResolvedValue([{ session_version: 3, is_active: true }]);
  });

  describe('login', () => {
    it('retorna access token, refresh token e usuário (sem o hash)', async () => {
      userFindUnique.mockResolvedValue(user());

      const result = await service.login('ana@exemplo.com', 'senha-correta');

      expect(result.tokenType).toBe('Bearer');
      expect(result.expiresIn).toBe(ACCESS_TTL);
      expect(result.user).toEqual({
        id: user().id,
        restaurantId: user().restaurantId,
        name: 'Ana',
        email: 'ana@exemplo.com',
        role: 'EMPLOYEE',
      });
      const payload = await jwt.verifyAsync<{ sub: string; ver: number }>(
        result.accessToken,
      );
      expect(payload.sub).toBe(user().id);
      expect(payload.ver).toBe(3);
    });

    it('guarda só o hash do refresh token, com a validade configurada', async () => {
      userFindUnique.mockResolvedValue(user());
      const before = Date.now();

      const result = await service.login('ana@exemplo.com', 'senha-correta');

      const { data } = tokenCreate.mock.calls[0][0];
      expect(data.userId).toBe(user().id);
      expect(data.tokenHash).toBe(hashRefreshToken(result.refreshToken));
      expect(data.tokenHash).not.toBe(result.refreshToken);
      expect(data.expiresAt.getTime()).toBeGreaterThanOrEqual(
        before + REFRESH_TTL * 1000,
      );
    });

    it('normaliza o e-mail antes de buscar', async () => {
      userFindUnique.mockResolvedValue(user());
      await service.login('  ANA@Exemplo.com ', 'senha-correta');
      expect(userFindUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { email: 'ana@exemplo.com' } }),
      );
    });

    it('recusa senha errada', async () => {
      userFindUnique.mockResolvedValue(user());
      await expect(
        service.login('ana@exemplo.com', 'errada'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('recusa e-mail inexistente com o mesmo erro da senha errada', async () => {
      userFindUnique.mockResolvedValue(null);
      const error = await service
        .login('nao@existe.com', 'x')
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect((error as UnauthorizedException).message).toBe(
        'E-mail ou senha inválidos',
      );
    });

    it('recusa se as sessões foram revogadas entre conferir a senha e emitir', async () => {
      userFindUnique.mockResolvedValue(user());
      queryRaw.mockResolvedValue([{ session_version: 4, is_active: true }]);
      await expect(
        service.login('ana@exemplo.com', 'senha-correta'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(tokenCreate).not.toHaveBeenCalled();
    });

    it('recusa usuário desativado', async () => {
      userFindUnique.mockResolvedValue({ ...user(), isActive: false });
      await expect(
        service.login('ana@exemplo.com', 'senha-correta'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('troca o refresh token por um novo na mesma família e marca o antigo como usado', async () => {
      tokenFindUnique.mockResolvedValue(storedToken());

      const result = await service.refresh('token-atual');

      expect(tokenFindUnique.mock.calls[0][0].where).toEqual({
        tokenHash: hashRefreshToken('token-atual'),
      });
      expect(tokenUpdateMany.mock.calls[0][0]).toMatchObject({
        where: { id: storedToken().id, revokedAt: null },
        data: { usedAt: expect.any(Date) },
      });
      const { data } = tokenCreate.mock.calls[0][0];
      expect(data.familyId).toBe(storedToken().familyId);
      expect(result.refreshToken).not.toBe('token-atual');
      expect(data.tokenHash).toBe(hashRefreshToken(result.refreshToken));
      const payload = await jwt.verifyAsync<{ sub: string; ver: number }>(
        result.accessToken,
      );
      expect(payload.sub).toBe(user().id);
      expect(payload.ver).toBe(3);
    });

    it('recusa token desconhecido', async () => {
      tokenFindUnique.mockResolvedValue(null);
      await expect(service.refresh('qualquer')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('recusa token expirado', async () => {
      tokenFindUnique.mockResolvedValue(
        storedToken({ expiresAt: new Date(Date.now() - 1) }),
      );
      await expect(service.refresh('token-atual')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenCreate).not.toHaveBeenCalled();
    });

    it('recusa token revogado', async () => {
      tokenFindUnique.mockResolvedValue(storedToken({ revokedAt: new Date() }));
      await expect(service.refresh('token-atual')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenCreate).not.toHaveBeenCalled();
    });

    it('recusa usuário desativado', async () => {
      tokenFindUnique.mockResolvedValue(
        storedToken({ user: { isActive: false } }),
      );
      await expect(service.refresh('token-atual')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenCreate).not.toHaveBeenCalled();
    });

    it('reapresentar o token dentro da tolerância (retry de rede) gera par novo sem revogar', async () => {
      const usedAt = new Date(Date.now() - 5_000);
      tokenFindUnique.mockResolvedValue(storedToken({ usedAt }));

      const result = await service.refresh('token-atual');

      expect(result.refreshToken).toEqual(expect.any(String));
      // Mantém o horário do primeiro uso (a tolerância não se estende a cada retry).
      expect(tokenUpdateMany.mock.calls[0][0].data).toEqual({ usedAt });
      expect(tokenUpdateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({ data: { revokedAt: expect.any(Date) } }),
      );
      expect(tokenCreate.mock.calls[0][0].data.familyId).toBe(
        storedToken().familyId,
      );
    });

    it('reuso depois da tolerância revoga a família inteira', async () => {
      tokenFindUnique.mockResolvedValue(
        storedToken({
          usedAt: new Date(Date.now() - REFRESH_TOKEN_REUSE_GRACE_MS - 1_000),
        }),
      );

      await expect(service.refresh('token-atual')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(tokenUpdateMany).toHaveBeenCalledWith({
        where: { familyId: storedToken().familyId, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(tokenCreate).not.toHaveBeenCalled();
    });

    it('trava o usuário antes de mexer no token e recusa se ele foi desativado', async () => {
      tokenFindUnique.mockResolvedValue(storedToken());
      queryRaw.mockResolvedValue([{ session_version: 3, is_active: false }]);

      await expect(service.refresh('token-atual')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(String(queryRaw.mock.calls[0][0].join('?'))).toContain(
        'FOR SHARE',
      );
      expect(tokenUpdateMany).not.toHaveBeenCalled();
      expect(tokenCreate).not.toHaveBeenCalled();
    });

    it('recusa quando a sessão foi revogada no meio da troca', async () => {
      tokenFindUnique.mockResolvedValue(storedToken());
      tokenUpdateMany.mockResolvedValue({ count: 0 });

      await expect(service.refresh('token-atual')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(tokenCreate).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revoga a família do token', async () => {
      tokenFindUnique.mockResolvedValue(storedToken());
      await service.logout('token-atual');
      expect(tokenUpdateMany).toHaveBeenCalledWith({
        where: { familyId: storedToken().familyId, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('não falha com token desconhecido', async () => {
      tokenFindUnique.mockResolvedValue(null);
      await expect(service.logout('qualquer')).resolves.toBeUndefined();
      expect(tokenUpdateMany).not.toHaveBeenCalled();
    });
  });
});
