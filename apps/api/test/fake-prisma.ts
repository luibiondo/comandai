import { randomUUID } from 'node:crypto';
import { Prisma } from '../src/generated/prisma/client.js';

type FakeUser = {
  id: string;
  restaurantId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'ADMIN' | 'EMPLOYEE';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type Select = Record<string, boolean> | undefined;

function pick(user: FakeUser, select: Select) {
  if (!select) return { ...user };
  return Object.fromEntries(
    Object.entries(user).filter(([key]) => select[key]),
  ) as Partial<FakeUser>;
}

/** PrismaService em memória com só o que os testes de auth/users usam. */
export function createFakePrisma() {
  const users = new Map<string, FakeUser>();

  return {
    users,
    addUser(
      data: Omit<FakeUser, 'id' | 'createdAt' | 'updatedAt' | 'isActive'> & {
        isActive?: boolean;
      },
    ) {
      const user: FakeUser = {
        id: randomUUID(),
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      };
      users.set(user.id, user);
      return user;
    },
    user: {
      findUnique: ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: Select;
      }) => {
        const found = where.id
          ? users.get(where.id)
          : [...users.values()].find((u) => u.email === where.email);
        return Promise.resolve(found ? pick(found, select) : null);
      },
      findMany: ({
        where,
        select,
      }: {
        where: { restaurantId: string };
        select?: Select;
      }) =>
        Promise.resolve(
          [...users.values()]
            .filter((u) => u.restaurantId === where.restaurantId)
            .map((u) => pick(u, select)),
        ),
      create: ({
        data,
        select,
      }: {
        data: Omit<FakeUser, 'id' | 'createdAt' | 'updatedAt' | 'isActive'>;
        select?: Select;
      }) => {
        if ([...users.values()].some((u) => u.email === data.email)) {
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError(
              'Unique constraint failed',
              {
                code: 'P2002',
                clientVersion: Prisma.prismaVersion.client,
              },
            ),
          );
        }
        const user: FakeUser = {
          id: randomUUID(),
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        users.set(user.id, user);
        return Promise.resolve(pick(user, select));
      },
    },
  };
}
