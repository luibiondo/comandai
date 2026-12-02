import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../../src/auth/password.js';
import {
  PrismaClient,
  type Prisma,
} from '../../src/generated/prisma/client.js';
import { TEST_DATABASE_URL } from './test-database-url.js';

export const PASSWORD = 'senha-de-teste';

export const testPrisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: TEST_DATABASE_URL }),
});

/** Esvazia todas as tabelas (negócio e refresh tokens). */
export async function resetDb(): Promise<void> {
  await testPrisma.$executeRawUnsafe(
    'TRUNCATE TABLE "tab_items", "tabs", "products", "categories", "dining_tables", "refresh_tokens", "users", "restaurants" CASCADE',
  );
}

export interface FixtureUser {
  id: string;
  email: string;
}

export interface Fixture {
  a: {
    id: string;
    admin: FixtureUser;
    employee: FixtureUser;
    tables: { t1: string; t2: string; t3: string; inactive9: string };
    categories: { drinks: string; food: string };
    products: { coke: string; steak: string; juice: string; retired: string };
  };
  b: {
    id: string;
    admin: FixtureUser;
    tables: { t1: string };
    products: { coke: string };
  };
}

// scrypt é lento de propósito: faz o hash uma vez por processo.
let passwordHash: Promise<string> | undefined;
const getPasswordHash = () => (passwordHash ??= hashPassword(PASSWORD));

/** Cria dois restaurantes com usuários, mesas, categorias e produtos. */
export async function seedFixture(): Promise<Fixture> {
  const hash = await getPasswordHash();
  const p = testPrisma;

  const restA = await p.restaurant.create({ data: { name: 'Restaurante A' } });
  const restB = await p.restaurant.create({ data: { name: 'Restaurante B' } });

  const user = (
    restaurantId: string,
    name: string,
    email: string,
    role: 'ADMIN' | 'EMPLOYEE',
  ) =>
    p.user.create({
      data: { restaurantId, name, email, role, passwordHash: hash },
      select: { id: true, email: true },
    });

  const adminA = await user(restA.id, 'Dona A', 'admin@a.test', 'ADMIN');
  const employeeA = await user(
    restA.id,
    'Garçom A',
    'garcom@a.test',
    'EMPLOYEE',
  );
  const adminB = await user(restB.id, 'Dono B', 'admin@b.test', 'ADMIN');

  const table = (restaurantId: string, number: number, isActive = true) =>
    p.diningTable.create({
      data: { restaurantId, number, isActive },
      select: { id: true },
    });
  const t1 = await table(restA.id, 1);
  const t2 = await table(restA.id, 2);
  const t3 = await table(restA.id, 3);
  const t9 = await table(restA.id, 9, false);
  const tb1 = await table(restB.id, 1);

  const drinks = await p.category.create({
    data: { restaurantId: restA.id, name: 'Bebidas', sortOrder: 0 },
  });
  const food = await p.category.create({
    data: { restaurantId: restA.id, name: 'Pratos', sortOrder: 1 },
  });

  const product = (
    restaurantId: string,
    name: string,
    priceCents: number,
    categoryId: string | null,
    isActive = true,
  ) =>
    p.product.create({
      data: { restaurantId, name, priceCents, categoryId, isActive },
      select: { id: true },
    });
  const coke = await product(restA.id, 'Coca', 700, drinks.id);
  const steak = await product(restA.id, 'Filé', 5800, food.id);
  const juice = await product(restA.id, 'Suco', 500, null);
  const retired = await product(restA.id, 'Antigo', 900, null, false);
  const cokeB = await product(restB.id, 'Coca', 700, null);

  return {
    a: {
      id: restA.id,
      admin: adminA,
      employee: employeeA,
      tables: { t1: t1.id, t2: t2.id, t3: t3.id, inactive9: t9.id },
      categories: { drinks: drinks.id, food: food.id },
      products: {
        coke: coke.id,
        steak: steak.id,
        juice: juice.id,
        retired: retired.id,
      },
    },
    b: {
      id: restB.id,
      admin: adminB,
      tables: { t1: tb1.id },
      products: { coke: cokeB.id },
    },
  };
}

/** Dados de `createTab`. Sem `restaurantId`/`openedById`: restaurante A, garçom A. */
export type TabSeed = Omit<
  Prisma.TabUncheckedCreateInput,
  'restaurantId' | 'openedById'
> &
  Partial<Pick<Prisma.TabUncheckedCreateInput, 'restaurantId' | 'openedById'>>;

/** Grava a comanda direto no banco (sem passar pela API). */
export function createTab(fx: Fixture, data: TabSeed) {
  return testPrisma.tab.create({
    data: { restaurantId: fx.a.id, openedById: fx.a.employee.id, ...data },
  });
}
