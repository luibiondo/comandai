import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, loginAs } from './support/app.js';
import {
  createTab,
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

describe('Configurações do restaurante e CORS (e2e)', () => {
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

  const patch = async (email: string, body: unknown) =>
    request(app.getHttpServer())
      .patch('/restaurant')
      .set('Authorization', `Bearer ${await loginAs(app, email)}`)
      .send(body as object);

  it('GET /restaurant traz fuso e hora de corte padrão', async () => {
    const res = await request(app.getHttpServer())
      .get('/restaurant')
      .set('Authorization', `Bearer ${await loginAs(app, fx.a.employee.email)}`)
      .expect(200);
    expect(res.body).toEqual({
      id: fx.a.id,
      name: 'Restaurante A',
      serviceFeePercent: 10,
      timezone: 'America/Sao_Paulo',
      dayCutoffHour: 5,
    });
  });

  it('ADMIN altera nome, taxa, fuso e corte, e o GET reflete', async () => {
    const res = await patch(fx.a.admin.email, {
      name: '  Bar do Zé  ',
      serviceFeePercent: 0,
      timezone: 'America/Manaus',
      dayCutoffHour: 0,
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: fx.a.id,
      name: 'Bar do Zé',
      serviceFeePercent: 0,
      timezone: 'America/Manaus',
      dayCutoffHour: 0,
    });

    const get = await request(app.getHttpServer())
      .get('/restaurant')
      .set('Authorization', `Bearer ${await loginAs(app, fx.a.admin.email)}`)
      .expect(200);
    expect(get.body).toEqual(res.body);
  });

  it('grava o fuso na grafia canônica do IANA', async () => {
    const res = await patch(fx.a.admin.email, {
      timezone: 'america/new_york',
    });
    expect(res.status).toBe(200);
    expect(res.body.timezone).toBe('America/New_York');
    const row = await testPrisma.restaurant.findUniqueOrThrow({
      where: { id: fx.a.id },
    });
    expect(row.timezone).toBe('America/New_York');
  });

  it.each([
    ['UTC', 'UTC'],
    ['utc', 'UTC'],
    // A grafia canônica de Etc/UTC depende da versão do ICU do Node.
    ['Etc/UTC', expect.stringMatching(/UTC$/)],
    ['America/Sao_Paulo', 'America/Sao_Paulo'],
  ])('aceita o fuso %s', async (timezone, stored: unknown) => {
    const res = await patch(fx.a.admin.email, { timezone });
    expect(res.status).toBe(200);
    expect(res.body.timezone).toEqual(stored);
  });

  it('altera só os campos enviados', async () => {
    const res = await patch(fx.a.admin.email, { dayCutoffHour: 11 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      name: 'Restaurante A',
      serviceFeePercent: 10,
      dayCutoffHour: 11,
    });
  });

  it.each([
    ['taxa 31', { serviceFeePercent: 31 }],
    ['taxa negativa', { serviceFeePercent: -1 }],
    ['fuso inválido', { timezone: 'Lua/Base' }],
    ['offset +01:00', { timezone: '+01:00' }],
    ['offset -03:00', { timezone: '-03:00' }],
    ['abreviação EST', { timezone: 'EST' }],
    ['corte 12', { dayCutoffHour: 12 }],
    ['nome vazio', { name: '   ' }],
    ['corpo vazio', {}],
  ])('400 para %s', async (_label, body) => {
    expect((await patch(fx.a.admin.email, body)).status).toBe(400);
    const row = await testPrisma.restaurant.findUniqueOrThrow({
      where: { id: fx.a.id },
    });
    expect(row.serviceFeePercent).toBe(10);
    expect(row.dayCutoffHour).toBe(5);
  });

  it('403 para EMPLOYEE, sem alterar nada', async () => {
    expect((await patch(fx.a.employee.email, { name: 'Invasor' })).status).toBe(
      403,
    );
    const row = await testPrisma.restaurant.findUniqueOrThrow({
      where: { id: fx.a.id },
    });
    expect(row.name).toBe('Restaurante A');
  });

  it('401 sem login', async () => {
    await request(app.getHttpServer())
      .patch('/restaurant')
      .send({ name: 'X' })
      .expect(401);
  });

  it('não mexe no outro restaurante', async () => {
    expect((await patch(fx.a.admin.email, { name: 'Novo nome' })).status).toBe(
      200,
    );
    const b = await testPrisma.restaurant.findUniqueOrThrow({
      where: { id: fx.b.id },
    });
    expect(b.name).toBe('Restaurante B');
  });

  it('mudar a taxa não altera totais de comanda já fechada', async () => {
    const tab = await createTab(fx, {
      number: 1,
      status: 'CLOSED',
      closedById: fx.a.admin.id,
      closedAt: new Date(),
      subtotalCents: 1000,
      serviceFeeCents: 100,
      totalCents: 1100,
    });
    expect(
      (await patch(fx.a.admin.email, { serviceFeePercent: 20 })).status,
    ).toBe(200);
    const res = await request(app.getHttpServer())
      .get(`/tabs/${tab.id}`)
      .set('Authorization', `Bearer ${await loginAs(app, fx.a.admin.email)}`)
      .expect(200);
    expect(res.body.totals).toEqual({
      subtotalCents: 1000,
      serviceFeeCents: 100,
      totalCents: 1100,
    });
  });

  describe('CORS', () => {
    it('origem liberada recebe access-control-allow-origin', async () => {
      const res = await request(app.getHttpServer())
        .options('/restaurant')
        .set('Origin', 'http://localhost:3000')
        .set('Access-Control-Request-Method', 'PATCH');
      expect(res.headers['access-control-allow-origin']).toBe(
        'http://localhost:3000',
      );
    });

    it('origem desconhecida não recebe', async () => {
      const res = await request(app.getHttpServer())
        .options('/restaurant')
        .set('Origin', 'http://evil.example')
        .set('Access-Control-Request-Method', 'PATCH');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
