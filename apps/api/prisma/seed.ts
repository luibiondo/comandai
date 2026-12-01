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

  console.log(
    `Seed ok. Logins (senha "${DEV_PASSWORD}"): ${users.map((u) => `${u.email} (${u.role})`).join(', ')}`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
