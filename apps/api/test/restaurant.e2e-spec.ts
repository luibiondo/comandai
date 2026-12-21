import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, loginAs } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

describe('GET /restaurant (e2e)', () => {
  let app: INestApplication;
  let fx: Fixture;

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

  it('devolve o restaurante do usuário com a taxa padrão', async () => {
    const token = await loginAs(app, fx.a.employee.email);
    const res = await request(app.getHttpServer())
      .get('/restaurant')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body).toEqual({
      id: fx.a.id,
      name: 'Restaurante A',
      serviceFeePercent: 10,
      timezone: 'America/Sao_Paulo',
      dayCutoffHour: 5,
    });
  });

  it('cada restaurante vê só o seu', async () => {
    const token = await loginAs(app, fx.b.admin.email);
    const res = await request(app.getHttpServer())
      .get('/restaurant')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.id).toBe(fx.b.id);
  });

  it('exige login', async () => {
    await request(app.getHttpServer()).get('/restaurant').expect(401);
  });
});
