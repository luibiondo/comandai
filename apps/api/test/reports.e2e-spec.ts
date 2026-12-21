import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, loginAs } from './support/app.js';
import {
  createTab,
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

interface ItemSeed {
  productId: string;
  quantity: number;
  unitPriceCents: number;
  createdById: string;
  canceled?: boolean;
}

describe('Relatório de vendas (e2e)', () => {
  let app: INestApplication;
  let fx: Fixture;
  let number = 100;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb();
    fx = await seedFixture();
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  const get = async (email: string, query: Record<string, string>) =>
    request(app.getHttpServer())
      .get('/reports/sales')
      .query(query)
      .set('Authorization', `Bearer ${await loginAs(app, email)}`);

  /** Grava itens direto no banco, no restaurante da comanda. */
  async function addItems(
    tab: { id: string; restaurantId: string },
    items: ItemSeed[],
  ) {
    for (const item of items) {
      await testPrisma.tabItem.create({
        data: {
          restaurantId: tab.restaurantId,
          tabId: tab.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPriceCents: item.unitPriceCents,
          createdById: item.createdById,
          ...(item.canceled
            ? {
                canceledAt: new Date('2026-12-01T00:00:00Z'),
                canceledById: item.createdById,
                cancelReason: 'erro',
              }
            : {}),
        },
      });
    }
  }

  /** Comanda CLOSED com totais congelados e itens. */
  async function closedTab(
    closedAt: string,
    closedById: string,
    totals: [subtotal: number, fee: number],
    items: ItemSeed[] = [],
    restaurant: 'a' | 'b' = 'a',
  ) {
    const tab = await createTab(fx, {
      number: number++,
      status: 'CLOSED',
      closedAt: new Date(closedAt),
      closedById,
      subtotalCents: totals[0],
      serviceFeeCents: totals[1],
      totalCents: totals[0] + totals[1],
      ...(restaurant === 'b'
        ? { restaurantId: fx.b.id, openedById: fx.b.admin.id }
        : {}),
    });
    await addItems(tab, items);
    return tab;
  }

  /**
   * Restaurante A (São Paulo, corte às 5), período 2026-12-08..2026-12-11:
   * - T1 fechada 2026-12-10T04:30Z (01:30 local): conta em 12-09.
   * - T2 fechada 2026-12-10T15:00Z: 12-10. Preço do item diferente do cadastro.
   * - T3 fechada 2026-12-08T12:00Z por um caixa que não lançou nada: 12-08.
   * - 12-11 sem vendas.
   * Fora: comanda cancelada, comanda aberta, fechadas logo antes/depois do período, B.
   */
  async function seedSales() {
    const { coke, steak } = fx.a.products;
    const employee = fx.a.employee.id;
    const admin = fx.a.admin.id;
    const cashier = await testPrisma.user.create({
      data: {
        restaurantId: fx.a.id,
        name: 'Caixa A',
        email: 'caixa@a.test',
        role: 'ADMIN',
        passwordHash: 'x',
      },
    });

    await closedTab(
      '2026-12-10T04:30:00Z',
      employee,
      [7200, 720],
      [
        {
          productId: coke,
          quantity: 2,
          unitPriceCents: 700,
          createdById: employee,
        },
        {
          productId: steak,
          quantity: 1,
          unitPriceCents: 5800,
          createdById: admin,
        },
        {
          productId: coke,
          quantity: 1,
          unitPriceCents: 700,
          createdById: employee,
          canceled: true,
        },
      ],
    );
    await closedTab(
      '2026-12-10T15:00:00Z',
      admin,
      [5500, 0],
      [
        {
          productId: steak,
          quantity: 1,
          unitPriceCents: 5500,
          createdById: employee,
        },
      ],
    );
    await closedTab(
      '2026-12-08T12:00:00Z',
      cashier.id,
      [2100, 210],
      [
        {
          productId: coke,
          quantity: 3,
          unitPriceCents: 700,
          createdById: admin,
        },
      ],
    );

    // Fora do relatório.
    const canceled = await createTab(fx, {
      number: number++,
      status: 'CANCELED',
      closedAt: new Date('2026-12-09T15:00:00Z'),
      closedById: admin,
      cancelReason: 'desistiu',
    });
    await addItems(canceled, [
      {
        productId: steak,
        quantity: 4,
        unitPriceCents: 5800,
        createdById: employee,
      },
    ]);
    const open = await createTab(fx, { number: number++ });
    await addItems(open, [
      {
        productId: steak,
        quantity: 4,
        unitPriceCents: 5800,
        createdById: employee,
      },
    ]);
    await closedTab(
      '2026-12-08T07:59:59Z',
      admin,
      [1000, 100],
      [
        {
          productId: coke,
          quantity: 9,
          unitPriceCents: 700,
          createdById: admin,
        },
      ],
    ); // 04:59 de 12-08 = dia 12-07
    await closedTab(
      '2026-12-12T08:00:00Z',
      admin,
      [1000, 100],
      [
        {
          productId: coke,
          quantity: 9,
          unitPriceCents: 700,
          createdById: admin,
        },
      ],
    ); // 05:00 de 12-12
    await closedTab(
      '2026-12-09T15:00:00Z',
      fx.b.admin.id,
      [700, 70],
      [
        {
          productId: fx.b.products.coke,
          quantity: 1,
          unitPriceCents: 700,
          createdById: fx.b.admin.id,
        },
      ],
      'b',
    );

    // `productName` é o nome atual do produto.
    await testPrisma.product.update({
      where: { id: steak },
      data: { name: 'Filé mignon' },
    });
    return { cashier };
  }

  it('agrega comandas fechadas por dia operacional, produto e garçom', async () => {
    const { cashier } = await seedSales();

    const res = await get(fx.a.admin.email, {
      from: '2026-12-08',
      to: '2026-12-11',
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      from: '2026-12-08',
      to: '2026-12-11',
      timezone: 'America/Sao_Paulo',
      dayCutoffHour: 5,
      totals: {
        tabCount: 3,
        subtotalCents: 14800,
        serviceFeeCents: 930,
        totalCents: 15730,
        averageTicketCents: 5243, // round(15730 / 3)
      },
      byDay: [
        {
          date: '2026-12-08',
          tabCount: 1,
          subtotalCents: 2100,
          serviceFeeCents: 210,
          totalCents: 2310,
        },
        {
          date: '2026-12-09',
          tabCount: 1,
          subtotalCents: 7200,
          serviceFeeCents: 720,
          totalCents: 7920,
        },
        {
          date: '2026-12-10',
          tabCount: 1,
          subtotalCents: 5500,
          serviceFeeCents: 0,
          totalCents: 5500,
        },
        {
          date: '2026-12-11',
          tabCount: 0,
          subtotalCents: 0,
          serviceFeeCents: 0,
          totalCents: 0,
        },
      ],
      byProduct: [
        {
          productId: fx.a.products.steak,
          productName: 'Filé mignon',
          quantity: 2,
          totalCents: 11300,
        },
        {
          productId: fx.a.products.coke,
          productName: 'Coca',
          quantity: 5,
          totalCents: 3500,
        },
      ],
      byEmployee: [
        {
          user: { id: fx.a.admin.id, name: 'Dona A' },
          itemQuantity: 4,
          itemsTotalCents: 7900,
          tabsClosed: 1,
        },
        {
          user: { id: fx.a.employee.id, name: 'Garçom A' },
          itemQuantity: 3,
          itemsTotalCents: 6900,
          tabsClosed: 1,
        },
        {
          user: { id: cashier.id, name: 'Caixa A' },
          itemQuantity: 0,
          itemsTotalCents: 0,
          tabsClosed: 1,
        },
      ],
    });

    // A soma dos dias bate com o total.
    const days = res.body.byDay as { totalCents: number; tabCount: number }[];
    expect(days.reduce((sum, d) => sum + d.totalCents, 0)).toBe(
      res.body.totals.totalCents,
    );
    expect(days.reduce((sum, d) => sum + d.tabCount, 0)).toBe(
      res.body.totals.tabCount,
    );
  });

  it('usa o fuso e a hora de corte atuais do restaurante', async () => {
    await seedSales();
    await testPrisma.restaurant.update({
      where: { id: fx.a.id },
      data: { timezone: 'UTC', dayCutoffHour: 0 },
    });

    const res = await get(fx.a.admin.email, {
      from: '2026-12-10',
      to: '2026-12-10',
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      timezone: 'UTC',
      dayCutoffHour: 0,
      // T1 (04:30Z) agora conta no dia 10, junto com a T2.
      totals: { tabCount: 2, totalCents: 7920 + 5500 },
      byDay: [{ date: '2026-12-10', tabCount: 2, totalCents: 13420 }],
    });
  });

  it('período sem vendas: zeros, todos os dias e listas vazias', async () => {
    const res = await get(fx.a.admin.email, {
      from: '2026-12-30',
      to: '2027-01-01',
    });

    expect(res.status).toBe(200);
    const zero = {
      tabCount: 0,
      subtotalCents: 0,
      serviceFeeCents: 0,
      totalCents: 0,
    };
    expect(res.body).toEqual({
      from: '2026-12-30',
      to: '2027-01-01',
      timezone: 'America/Sao_Paulo',
      dayCutoffHour: 5,
      totals: { ...zero, averageTicketCents: 0 },
      byDay: [
        { date: '2026-12-30', ...zero },
        { date: '2026-12-31', ...zero },
        { date: '2027-01-01', ...zero },
      ],
      byProduct: [],
      byEmployee: [],
    });
  });

  it('nunca mistura restaurantes', async () => {
    await seedSales();

    const res = await get(fx.b.admin.email, {
      from: '2026-12-08',
      to: '2026-12-11',
    });

    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({
      tabCount: 1,
      subtotalCents: 700,
      serviceFeeCents: 70,
      totalCents: 770,
      averageTicketCents: 770,
    });
    expect(res.body.byProduct).toEqual([
      {
        productId: fx.b.products.coke,
        productName: 'Coca',
        quantity: 1,
        totalCents: 700,
      },
    ]);
    expect(res.body.byEmployee).toEqual([
      {
        user: { id: fx.b.admin.id, name: 'Dono B' },
        itemQuantity: 1,
        itemsTotalCents: 700,
        tabsClosed: 1,
      },
    ]);
  });

  it('aceita até 366 dias', async () => {
    const res = await get(fx.a.admin.email, {
      from: '2024-01-01',
      to: '2024-12-31',
    });
    expect(res.status).toBe(200);
    expect(res.body.byDay).toHaveLength(366);
  });

  it.each([
    ['to antes de from', { from: '2026-12-10', to: '2026-12-09' }],
    ['mais de 366 dias', { from: '2026-01-01', to: '2027-01-02' }],
  ])('400 INVALID_RANGE: %s', async (_label, query) => {
    const res = await get(fx.a.admin.email, query);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ statusCode: 400, code: 'INVALID_RANGE' });
  });

  it.each([
    ['data inexistente', { from: '2026-02-30', to: '2026-03-01' }],
    ['formato errado', { from: '2026-1-01', to: '2026-01-02' }],
    ['data-hora', { from: '2026-01-01T00:00:00Z', to: '2026-01-02' }],
    ['sem to', { from: '2026-01-01' }],
    ['sem from', { to: '2026-01-01' }],
  ])('400 de validação: %s', async (_label, query) => {
    const res = await get(fx.a.admin.email, query);
    expect(res.status).toBe(400);
    expect(res.body.code).toBeUndefined();
  });

  it('não depende do TimeZone da sessão do Postgres (viradas exatas do dia)', async () => {
    // `closed_at` é TIMESTAMP sem fuso (guarda UTC): comparar com timestamptz faria o
    // Postgres converter pelo fuso da sessão e jogar comandas no dia errado.
    const edges: [closedAt: string, totalCents: number][] = [
      ['2026-12-09T07:59:59.999Z', 1], // 04:59 de 12-09 = dia 12-08: fora
      ['2026-12-10T07:59:59.999Z', 10], // 12-09
      ['2026-12-10T08:00:00.000Z', 100], // 12-10
      ['2026-12-11T07:59:59.999Z', 1_000], // 12-10
      ['2026-12-11T08:00:00.000Z', 10_000], // 12-11
      ['2026-12-12T07:59:59.999Z', 100_000], // 12-11
      ['2026-12-12T08:00:00.000Z', 1_000_000], // 12-12: fora
    ];
    for (const [closedAt, total] of edges) {
      await closedTab(closedAt, fx.a.admin.id, [total, 0]);
    }
    const query = { from: '2026-12-09', to: '2026-12-11' };
    const expected = {
      totals: { tabCount: 5, totalCents: 111_110 },
      byDay: [
        { date: '2026-12-09', tabCount: 1, totalCents: 10 },
        { date: '2026-12-10', tabCount: 2, totalCents: 1_100 },
        { date: '2026-12-11', tabCount: 2, totalCents: 110_000 },
      ],
    };

    const utc = await get(fx.a.admin.email, query);
    expect(utc.status).toBe(200);
    expect(utc.body).toMatchObject(expected);

    for (const sessionTimeZone of ['America/Sao_Paulo', 'Asia/Tokyo']) {
      const tzApp = await createTestApp({ sessionTimeZone });
      try {
        const [{ TimeZone }] = await tzApp.get(PrismaService).$queryRaw<
          { TimeZone: string }[]
        >`SHOW TimeZone`;
        expect(TimeZone).toBe(sessionTimeZone);

        const res = await request(tzApp.getHttpServer())
          .get('/reports/sales')
          .query(query)
          .set(
            'Authorization',
            `Bearer ${await loginAs(tzApp, fx.a.admin.email)}`,
          );
        expect(res.status, sessionTimeZone).toBe(200);
        expect(res.body, sessionTimeZone).toEqual(utc.body);
      } finally {
        await tzApp.close();
      }
    }
  });

  it('403 para EMPLOYEE', async () => {
    const res = await get(fx.a.employee.email, {
      from: '2026-12-08',
      to: '2026-12-11',
    });
    expect(res.status).toBe(403);
  });

  it('401 sem login', async () => {
    await request(app.getHttpServer())
      .get('/reports/sales')
      .query({ from: '2026-12-08', to: '2026-12-11' })
      .expect(401);
  });
});
