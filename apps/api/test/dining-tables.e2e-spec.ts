import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, loginAs } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

describe('GET /dining-tables (e2e)', () => {
  let app: INestApplication;
  let fx: Fixture;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb();
    fx = await seedFixture();
    token = await loginAs(app, fx.a.employee.email);
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  const get = () =>
    request(app.getHttpServer())
      .get('/dining-tables')
      .set('Authorization', `Bearer ${token}`);

  const createTab = (data: {
    number: number;
    diningTableId: string;
    status?: 'OPEN' | 'CLOSED';
    openedAt?: Date;
  }) =>
    testPrisma.tab.create({
      data: {
        restaurantId: fx.a.id,
        openedById: fx.a.employee.id,
        ...data,
      },
    });

  const addItem = (
    tabId: string,
    productId: string,
    quantity: number,
    unitPriceCents: number,
    canceledAt?: Date,
  ) =>
    testPrisma.tabItem.create({
      data: {
        restaurantId: fx.a.id,
        tabId,
        productId,
        quantity,
        unitPriceCents,
        createdById: fx.a.employee.id,
        canceledAt,
      },
    });

  it('exige login', async () => {
    await request(app.getHttpServer()).get('/dining-tables').expect(401);
  });

  it('lista mesas ativas por número com ocupação', async () => {
    const older = new Date('2026-01-01T10:00:00.000Z');
    const newer = new Date('2026-01-01T11:00:00.000Z');
    const tab1 = await createTab({
      number: 10,
      diningTableId: fx.a.tables.t1,
      openedAt: newer,
    });
    const tab2 = await createTab({
      number: 11,
      diningTableId: fx.a.tables.t1,
      openedAt: older,
    });
    await addItem(tab1.id, fx.a.products.coke, 2, 700);
    await addItem(tab2.id, fx.a.products.steak, 1, 5800);
    await addItem(tab2.id, fx.a.products.juice, 3, 500, new Date());

    const res = await get().expect(200);
    expect(res.body.map((t: { number: number }) => t.number)).toEqual([
      1, 2, 3,
    ]);
    expect(res.body[0]).toEqual({
      id: fx.a.tables.t1,
      number: 1,
      openTabCount: 2,
      openSince: older.toISOString(),
      openSubtotalCents: 7200,
    });
    expect(res.body[1]).toEqual({
      id: fx.a.tables.t2,
      number: 2,
      openTabCount: 0,
      openSince: null,
      openSubtotalCents: 0,
    });
  });

  it('comanda fechada não conta como ocupação', async () => {
    const tab = await createTab({
      number: 10,
      diningTableId: fx.a.tables.t1,
      status: 'CLOSED',
    });
    await addItem(tab.id, fx.a.products.coke, 2, 700);

    const res = await get().expect(200);
    expect(res.body[0]).toMatchObject({
      number: 1,
      openTabCount: 0,
      openSince: null,
      openSubtotalCents: 0,
    });
  });

  it('não mostra mesas de outro restaurante', async () => {
    const res = await get().expect(200);
    const ids = res.body.map((t: { id: string }) => t.id);
    expect(ids).not.toContain(fx.b.tables.t1);
    expect(ids).toHaveLength(3);
  });
});
