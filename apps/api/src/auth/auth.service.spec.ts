import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { hashPassword } from './password.js';
import type { PrismaService } from '../prisma/prisma.service.js';

const SECRET = 's'.repeat(32);

describe('AuthService', () => {
  let passwordHash: string;
  const findUnique = vi.fn();
  const prisma = { user: { findUnique } } as unknown as PrismaService;
  const jwt = new JwtService({ secret: SECRET });
  const service = new AuthService(prisma, jwt);

  const user = () => ({
    id: '019a0000-0000-7000-8000-000000000001',
    restaurantId: '019a0000-0000-7000-8000-000000000002',
    name: 'Ana',
    email: 'ana@exemplo.com',
    role: 'EMPLOYEE' as const,
    isActive: true,
    passwordHash,
  });

  beforeAll(async () => {
    passwordHash = await hashPassword('senha-correta');
  });

  beforeEach(() => findUnique.mockReset());

  it('retorna token e usuário (sem o hash) com credenciais válidas', async () => {
    findUnique.mockResolvedValue(user());

    const result = await service.login('ana@exemplo.com', 'senha-correta');

    expect(result.tokenType).toBe('Bearer');
    expect(result.user).toEqual({
      id: user().id,
      restaurantId: user().restaurantId,
      name: 'Ana',
      email: 'ana@exemplo.com',
      role: 'EMPLOYEE',
    });
    const payload = await jwt.verifyAsync<{ sub: string }>(result.accessToken);
    expect(payload.sub).toBe(user().id);
  });

  it('normaliza o e-mail antes de buscar', async () => {
    findUnique.mockResolvedValue(user());
    await service.login('  ANA@Exemplo.com ', 'senha-correta');
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'ana@exemplo.com' } }),
    );
  });

  it('recusa senha errada', async () => {
    findUnique.mockResolvedValue(user());
    await expect(
      service.login('ana@exemplo.com', 'errada'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('recusa e-mail inexistente com o mesmo erro da senha errada', async () => {
    findUnique.mockResolvedValue(null);
    const error = await service
      .login('nao@existe.com', 'x')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).message).toBe(
      'E-mail ou senha inválidos',
    );
  });

  it('recusa usuário desativado', async () => {
    findUnique.mockResolvedValue({ ...user(), isActive: false });
    await expect(
      service.login('ana@exemplo.com', 'senha-correta'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
