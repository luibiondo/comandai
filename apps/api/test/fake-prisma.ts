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
  sessionVersion: number;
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

type FakeRefreshToken = {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
};

type TokenWhere = Partial<
  Pick<FakeRefreshToken, 'id' | 'familyId' | 'usedAt' | 'revokedAt'>
>;

const matches = (token: FakeRefreshToken, where: TokenWhere) =>
  Object.entries(where).every(
    ([key, value]) => token[key as keyof FakeRefreshToken] === value,
  );

/** PrismaService em memória com só o que os testes de auth/users usam. */
export function createFakePrisma() {
  const users = new Map<string, FakeUser>();
  const refreshTokens = new Map<string, FakeRefreshToken>();

  const fake = {
    users,
    refreshTokens,
    // Sem transação de verdade: o callback recebe o próprio fake.
    $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn(fake),
    // Só o `lockUserSession` usa SQL cru: o único parâmetro é o id do usuário.
    $queryRaw: (_sql: TemplateStringsArray, userId: string) => {
      const user = users.get(userId);
      return Promise.resolve(
        user
          ? [
              {
                session_version: user.sessionVersion,
                is_active: user.isActive,
              },
            ]
          : [],
      );
    },
    refreshToken: {
      findUnique: ({ where }: { where: { tokenHash: string } }) => {
        const token = [...refreshTokens.values()].find(
          (t) => t.tokenHash === where.tokenHash,
        );
        if (!token) return Promise.resolve(null);
        const user = users.get(token.userId);
        return Promise.resolve({
          ...token,
          user: { isActive: user?.isActive ?? false },
        });
      },
      create: ({
        data,
      }: {
        data: Pick<
          FakeRefreshToken,
          'userId' | 'familyId' | 'tokenHash' | 'expiresAt'
        >;
      }) => {
        const token: FakeRefreshToken = {
          id: randomUUID(),
          usedAt: null,
          revokedAt: null,
          createdAt: new Date(),
          ...data,
        };
        refreshTokens.set(token.id, token);
        return Promise.resolve(token);
      },
      updateMany: ({
        where,
        data,
      }: {
        where: TokenWhere;
        data: Partial<FakeRefreshToken>;
      }) => {
        const targets = [...refreshTokens.values()].filter((t) =>
          matches(t, where),
        );
        targets.forEach((t) => Object.assign(t, data));
        return Promise.resolve({ count: targets.length });
      },
    },
    addUser(
      data: Omit<
        FakeUser,
        'id' | 'createdAt' | 'updatedAt' | 'isActive' | 'sessionVersion'
      > & {
        isActive?: boolean;
      },
    ) {
      const user: FakeUser = {
        id: randomUUID(),
        isActive: true,
        sessionVersion: 0,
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
        data: Omit<
          FakeUser,
          'id' | 'createdAt' | 'updatedAt' | 'isActive' | 'sessionVersion'
        >;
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
          sessionVersion: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        users.set(user.id, user);
        return Promise.resolve(pick(user, select));
      },
    },
  };

  return fake;
}
