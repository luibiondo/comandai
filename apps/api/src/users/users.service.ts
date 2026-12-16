import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { hashPassword, normalizeEmail } from '../auth/password.js';
import { revokeAllSessions } from '../auth/sessions.js';
import { DomainError } from '../common/domain-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  userSelect,
  type CreateUserInput,
  type UpdateUserRequest,
} from './users.schemas.js';

const userNotFound = () =>
  new DomainError(
    HttpStatus.NOT_FOUND,
    'USER_NOT_FOUND',
    'Usuário não encontrado',
  );

const selfLockout = (message: string) =>
  new DomainError(HttpStatus.CONFLICT, 'SELF_LOCKOUT', message);

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(restaurantId: string) {
    return this.prisma.user.findMany({
      where: { restaurantId },
      select: userSelect,
      orderBy: { name: 'asc' },
    });
  }

  /** Cria o usuário sempre no restaurante de quem está chamando (nunca no informado pelo cliente). */
  async create(restaurantId: string, input: CreateUserInput) {
    try {
      return await this.prisma.user.create({
        data: {
          restaurantId,
          name: input.name,
          email: normalizeEmail(input.email),
          passwordHash: await hashPassword(input.password),
          role: input.role,
        },
        select: userSelect,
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
   * Altera nome, papel ou status de um usuário do restaurante de quem chama.
   * O ADMIN não muda o próprio papel nem se desativa (D12). Desativar revoga
   * todas as sessões do usuário na mesma transação.
   */
  async update(caller: AuthUser, id: string, input: UpdateUserRequest) {
    const isSelf = id === caller.id;
    if (
      isSelf &&
      ((input.role !== undefined && input.role !== caller.role) ||
        input.isActive === false)
    ) {
      throw selfLockout('Você não pode mudar o próprio papel nem se desativar');
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({
        where: { id, restaurantId: caller.restaurantId },
        select: { id: true },
      });
      if (!target) throw userNotFound();

      const user = await tx.user.update({
        where: { id },
        data: { name: input.name, role: input.role, isActive: input.isActive },
        select: userSelect,
      });
      if (input.isActive === false) await revokeAllSessions(tx, id);
      return user;
    });
  }

  /**
   * Define uma senha nova para um funcionário (D13) e encerra todas as sessões
   * dele. Para a própria senha, o usuário usa `PATCH /auth/me/password`.
   */
  async setPassword(caller: AuthUser, id: string, password: string) {
    if (id === caller.id) {
      throw selfLockout(
        'Para trocar a própria senha use PATCH /auth/me/password',
      );
    }
    const passwordHash = await hashPassword(password);

    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id, restaurantId: caller.restaurantId },
        data: { passwordHash },
      });
      if (count !== 1) throw userNotFound();
      await revokeAllSessions(tx, id);
    });
  }
}
