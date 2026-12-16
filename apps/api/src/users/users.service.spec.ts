import { DomainError } from '../common/domain-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { UsersService } from './users.service.js';
import { verifyPassword } from '../auth/password.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('UsersService', () => {
  const create = vi.fn();
  const findMany = vi.fn();
  const prisma = { user: { create, findMany } } as unknown as PrismaService;
  const service = new UsersService(prisma);
  const restaurantId = '019a0000-0000-7000-8000-000000000002';

  beforeEach(() => {
    create.mockReset();
    findMany.mockReset();
  });

  it('cria o usuário no restaurante de quem chamou, com e-mail normalizado e senha com hash', async () => {
    create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'novo', ...data }),
    );

    await service.create(restaurantId, {
      name: 'Bruno',
      email: ' Bruno@Exemplo.com',
      password: 'senha-do-bruno',
      role: 'EMPLOYEE',
    });

    const { data, select } = create.mock.calls[0][0];
    expect(data.restaurantId).toBe(restaurantId);
    expect(data.email).toBe('bruno@exemplo.com');
    expect(data.passwordHash).not.toBe('senha-do-bruno');
    await expect(
      verifyPassword('senha-do-bruno', data.passwordHash),
    ).resolves.toBe(true);
    expect(select.passwordHash).toBeUndefined();
  });

  it('responde 409 EMAIL_IN_USE quando o e-mail já existe', async () => {
    create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
      }),
    );

    const error = await service
      .create(restaurantId, {
        name: 'Bruno',
        email: 'bruno@exemplo.com',
        password: 'senha-do-bruno',
        role: 'EMPLOYEE',
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({ code: 'EMAIL_IN_USE' });
    expect((error as DomainError).getStatus()).toBe(409);
  });

  it('lista só os usuários do restaurante informado', async () => {
    findMany.mockResolvedValue([]);
    await service.findAll(restaurantId);
    expect(findMany.mock.calls[0][0].where).toEqual({ restaurantId });
  });
});
