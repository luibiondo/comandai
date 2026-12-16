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
import { uuidv7 } from './support/ids.js';
import { holdTransaction } from './support/locks.js';

describe('Mesas, gestão (e2e)', () => {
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

  const call = async (
    method: 'get' | 'post' | 'patch',
    path: string,
    email: string,
    body?: unknown,
  ) => {
    const req = request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${await loginAs(app, email)}`);
    return body === undefined ? req : req.send(body as object);
  };
  const admin = () => fx.a.admin.email;
  const numbers = (body: { number: number }[]) => body.map((t) => t.number);

  describe('GET /dining-tables?includeInactive', () => {
    it('ADMIN com includeInactive=true vê a mesa inativa', async () => {
      const res = await call(
        'get',
        '/dining-tables?includeInactive=true',
        admin(),
      );
      expect(res.status).toBe(200);
      expect(numbers(res.body)).toEqual([1, 2, 3, 9]);
      const nine = res.body.find((t: { number: number }) => t.number === 9);
      expect(nine).toMatchObject({
        id: fx.a.tables.inactive9,
        isActive: false,
      });
      expect(res.body[0].isActive).toBe(true);
    });

    it('sem o parâmetro ou com false só vêm as ativas', async () => {
      for (const qs of ['', '?includeInactive=false']) {
        const res = await call('get', `/dining-tables${qs}`, admin());
        expect(numbers(res.body)).toEqual([1, 2, 3]);
      }
    });

    it('EMPLOYEE tem o parâmetro ignorado', async () => {
      const res = await call(
        'get',
        '/dining-tables?includeInactive=true',
        fx.a.employee.email,
      );
      expect(res.status).toBe(200);
      expect(numbers(res.body)).toEqual([1, 2, 3]);
    });

    it('valor inválido de includeInactive é 400', async () => {
      const res = await call(
        'get',
        '/dining-tables?includeInactive=1',
        admin(),
      );
      expect(res.status).toBe(400);
    });
  });

  describe('POST /dining-tables', () => {
    it('cria a mesa 10 com ocupação zerada', async () => {
      const res = await call('post', '/dining-tables', admin(), {
        number: 10,
      });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        id: expect.any(String),
        number: 10,
        isActive: true,
        openTabCount: 0,
        openSince: null,
        openSubtotalCents: 0,
      });
      const row = await testPrisma.diningTable.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(row.restaurantId).toBe(fx.a.id);
    });

    it('número já usado (inclusive por mesa inativa) é 409', async () => {
      for (const number of [1, 9]) {
        const res = await call('post', '/dining-tables', admin(), { number });
        expect(res.status).toBe(409);
        expect(res.body.code).toBe('DINING_TABLE_NUMBER_IN_USE');
      }
    });

    it('o mesmo número em outro restaurante é permitido', async () => {
      const res = await call('post', '/dining-tables', fx.b.admin.email, {
        number: 2,
      });
      expect(res.status).toBe(201);
    });

    it('valida o número', async () => {
      for (const body of [
        {},
        { number: 0 },
        { number: 10000 },
        { number: 1.5 },
      ]) {
        const res = await call('post', '/dining-tables', admin(), body);
        expect(res.status).toBe(400);
      }
    });

    it('EMPLOYEE recebe 403 e sem login 401', async () => {
      const res = await call('post', '/dining-tables', fx.a.employee.email, {
        number: 10,
      });
      expect(res.status).toBe(403);
      await request(app.getHttpServer())
        .post('/dining-tables')
        .send({ number: 10 })
        .expect(401);
    });
  });

  describe('PATCH /dining-tables/:id', () => {
    const patch = (id: string, body: unknown, email = admin()) =>
      call('patch', `/dining-tables/${id}`, email, body);

    it('renumera', async () => {
      const res = await patch(fx.a.tables.t3, { number: 30 });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: fx.a.tables.t3,
        number: 30,
        isActive: true,
      });
    });

    it('renumerar para número usado é 409', async () => {
      const res = await patch(fx.a.tables.t3, { number: 1 });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('DINING_TABLE_NUMBER_IN_USE');
    });

    it('desativa mesa livre e reativa', async () => {
      const off = await patch(fx.a.tables.t2, { isActive: false });
      expect(off.status).toBe(200);
      expect(off.body.isActive).toBe(false);
      const on = await patch(fx.a.tables.t2, { isActive: true });
      expect(on.status).toBe(200);
      expect(on.body.isActive).toBe(true);
    });

    it('mesa com comanda aberta não desativa (409)', async () => {
      await createTab(fx, { number: 10, diningTableId: fx.a.tables.t1 });
      const res = await patch(fx.a.tables.t1, { isActive: false });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('DINING_TABLE_HAS_OPEN_TABS');
      const row = await testPrisma.diningTable.findUniqueOrThrow({
        where: { id: fx.a.tables.t1 },
      });
      expect(row.isActive).toBe(true);
    });

    it('comanda fechada não impede a desativação', async () => {
      await createTab(fx, {
        number: 10,
        diningTableId: fx.a.tables.t1,
        status: 'CLOSED',
        closedAt: new Date(),
      });
      const res = await patch(fx.a.tables.t1, { isActive: false });
      expect(res.status).toBe(200);
    });

    it('corpo vazio ou inválido é 400', async () => {
      for (const body of [{}, { number: 0 }, { isActive: 'sim' }]) {
        const res = await patch(fx.a.tables.t1, body);
        expect(res.status).toBe(400);
      }
    });

    it('mesa de outro restaurante ou inexistente é 404', async () => {
      for (const id of [fx.b.tables.t1, uuidv7()]) {
        const res = await patch(id, { number: 50 });
        expect(res.status).toBe(404);
        expect(res.body.code).toBe('DINING_TABLE_NOT_FOUND');
      }
      const row = await testPrisma.diningTable.findUniqueOrThrow({
        where: { id: fx.b.tables.t1 },
      });
      expect(row.number).toBe(1);
    });

    it('EMPLOYEE recebe 403', async () => {
      const res = await patch(
        fx.a.tables.t1,
        { number: 50 },
        fx.a.employee.email,
      );
      expect(res.status).toBe(403);
    });
  });

  describe('concorrência', () => {
    it('desativação que espera uma comanda sendo aberta vê a comanda e dá 409', async () => {
      // Abertura em andamento: tx com a mesa travada FOR SHARE e a comanda criada, sem commit.
      const holder = await holdTransaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${fx.a.tables.t1}::uuid FOR SHARE`;
        await tx.tab.create({
          data: {
            restaurantId: fx.a.id,
            number: 10,
            diningTableId: fx.a.tables.t1,
            openedById: fx.a.employee.id,
          },
        });
      });
      const response = call(
        'patch',
        `/dining-tables/${fx.a.tables.t1}`,
        admin(),
        { isActive: false },
      ).then((res) => res);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('DINING_TABLE_HAS_OPEN_TABS');
    });

    it('abertura de comanda que espera a desativação em andamento recebe 404 e não abre nada', async () => {
      // Desativação em andamento: mesa travada FOR UPDATE e já inativa, sem commit.
      const holder = await holdTransaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${fx.a.tables.t1}::uuid FOR UPDATE`;
        await tx.diningTable.update({
          where: { id: fx.a.tables.t1 },
          data: { isActive: false },
        });
      });
      const tabId = uuidv7();
      const response = call('post', '/tabs', fx.a.employee.email, {
        id: tabId,
        number: 10,
        diningTableId: fx.a.tables.t1,
      }).then((res) => res);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('DINING_TABLE_NOT_FOUND');
      expect(await testPrisma.tab.count({ where: { id: tabId } })).toBe(0);
    });
  });
});
