import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { hashPassword, normalizeEmail } from '../auth/password.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { userSelect, type CreateUserInput } from './users.schemas.js';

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
        throw new ConflictException('Já existe um usuário com este e-mail');
      }
      throw error;
    }
  }
}
