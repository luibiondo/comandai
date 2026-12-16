// Seed de DESENVOLVIMENTO: cria um restaurante de exemplo com usuários, mesas e cardápio.
// Idempotente (pode rodar várias vezes). Uso: npm run db:seed
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/auth/password.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('O seed de desenvolvimento não pode rodar em produção.');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL não definida.');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const RESTAURANT_ID = '01930000-0000-7000-8000-000000000001';
const DEV_PASSWORD = 'comandai123';

const menu: Record<string, { name: string; priceCents: number }[]> = {
  Bebidas: [
    { name: 'Água sem gás', priceCents: 500 },
    { name: 'Refrigerante lata', priceCents: 700 },
    { name: 'Suco natural', priceCents: 1000 },
    { name: 'Cerveja long neck', priceCents: 1200 },
  ],
  Pratos: [
    { name: 'Prato feito', priceCents: 3200 },
    { name: 'Filé à parmegiana', priceCents: 5800 },
    { name: 'Salada da casa', priceCents: 2600 },
  ],
  Sobremesas: [
    { name: 'Pudim', priceCents: 1400 },
    { name: 'Petit gâteau', priceCents: 2200 },
  ],
};

async function main() {
  await prisma.restaurant.upsert({
    where: { id: RESTAURANT_ID },
    update: {},
    create: { id: RESTAURANT_ID, name: 'Restaurante Exemplo' },
  });

  const passwordHash = await hashPassword(DEV_PASSWORD);
  const users = [
    {
      name: 'Admin Exemplo',
      email: 'admin@comandai.dev',
      role: 'ADMIN' as const,
    },
    {
      name: 'Garçom Exemplo',
      email: 'garcom@comandai.dev',
      role: 'EMPLOYEE' as const,
    },
  ];
  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: { ...user, restaurantId: RESTAURANT_ID, passwordHash },
    });
  }

  for (let number = 1; number <= 10; number++) {
    await prisma.diningTable.upsert({
      where: { restaurantId_number: { restaurantId: RESTAURANT_ID, number } },
      update: {},
      create: { restaurantId: RESTAURANT_ID, number },
    });
  }

  let sortOrder = 0;
  for (const [categoryName, products] of Object.entries(menu)) {
    const category = await prisma.category.upsert({
      where: {
        restaurantId_name: { restaurantId: RESTAURANT_ID, name: categoryName },
      },
      update: {},
      create: {
        restaurantId: RESTAURANT_ID,
        name: categoryName,
        sortOrder: sortOrder++,
      },
    });
    for (const product of products) {
      const exists = await prisma.product.findFirst({
        where: { restaurantId: RESTAURANT_ID, name: product.name },
      });
      if (!exists) {
        await prisma.product.create({
          data: {
            ...product,
            restaurantId: RESTAURANT_ID,
            categoryId: category.id,
          },
        });
      }
    }
  }

  await seedSampleTabs();

  console.log(
    `Seed ok. Logins (senha "${DEV_PASSWORD}"): ${users.map((u) => `${u.email} (${u.role})`).join(', ')}`,
  );
}

/** Comandas abertas de exemplo, com ids fixos (UUID v7) para o seed poder rodar de novo. */
async function seedSampleTabs() {
  const waiter = await prisma.user.findUniqueOrThrow({
    where: { email: 'garcom@comandai.dev' },
  });
  const table1 = await prisma.diningTable.findUniqueOrThrow({
    where: { restaurantId_number: { restaurantId: RESTAURANT_ID, number: 1 } },
  });
  const byName = async (name: string) =>
    prisma.product.findFirstOrThrow({
      where: { restaurantId: RESTAURANT_ID, name },
    });

  const samples = [
    {
      id: '01930000-0000-7000-8000-0000000000a1',
      number: 1,
      diningTableId: table1.id,
      customerName: null,
      items: [
        {
          id: '01930000-0000-7000-8000-0000000000b1',
          name: 'Prato feito',
          quantity: 2,
        },
        {
          id: '01930000-0000-7000-8000-0000000000b2',
          name: 'Refrigerante lata',
          quantity: 2,
        },
      ],
    },
    {
      id: '01930000-0000-7000-8000-0000000000a2',
      number: 50,
      diningTableId: null,
      customerName: 'Balcão',
      items: [],
    },
  ];

  for (const sample of samples) {
    if (await prisma.tab.findUnique({ where: { id: sample.id } })) continue;
    const taken = await prisma.tab.findFirst({
      where: {
        restaurantId: RESTAURANT_ID,
        number: sample.number,
        status: 'OPEN',
      },
    });
    if (taken) continue; // número já em uso por outra comanda aberta
    await prisma.tab.create({
      data: {
        id: sample.id,
        restaurantId: RESTAURANT_ID,
        number: sample.number,
        diningTableId: sample.diningTableId,
        customerName: sample.customerName,
        openedById: waiter.id,
      },
    });
    for (const item of sample.items) {
      const product = await byName(item.name);
      await prisma.tabItem.create({
        data: {
          id: item.id,
          restaurantId: RESTAURANT_ID,
          tabId: sample.id,
          productId: product.id,
          quantity: item.quantity,
          unitPriceCents: product.priceCents,
          createdById: waiter.id,
        },
      });
    }
  }
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
