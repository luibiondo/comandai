import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, loginAs } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

describe('GET /catalog (e2e)', () => {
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
      .get('/catalog')
      .set('Authorization', `Bearer ${token}`);

  it('lista só produtos ativos do restaurante', async () => {
    const res = await get().expect(200);
    expect(res.body.products.map((p: { name: string }) => p.name)).toEqual([
      'Coca',
      'Filé',
      'Suco',
    ]);
    const ids = res.body.products.map((p: { id: string }) => p.id);
    expect(ids).not.toContain(fx.a.products.retired);
    expect(ids).not.toContain(fx.b.products.coke);
  });

  it('ordena categorias por sortOrder', async () => {
    const res = await get().expect(200);
    expect(res.body.categories.map((c: { id: string }) => c.id)).toEqual([
      fx.a.categories.drinks,
      fx.a.categories.food,
    ]);
  });

  it('produto sem categoria vem com categoryId null', async () => {
    const res = await get().expect(200);
    const juice = res.body.products.find(
      (p: { id: string }) => p.id === fx.a.products.juice,
    );
    expect(juice.categoryId).toBeNull();
  });

  it('responde 304 com If-None-Match do ETag anterior', async () => {
    const first = await get().expect(200);
    const etag = first.headers['etag'];
    expect(etag).toBeTruthy();
    await get().set('If-None-Match', etag).expect(304);
  });
});
