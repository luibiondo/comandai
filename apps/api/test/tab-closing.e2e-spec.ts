import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { lockOpenTab } from '../src/tabs/tab-lock.js';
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

/** 2 × coca (700) com a taxa padrão de 10%. */
const TWO_COKES_TOTALS = {
  subtotalCents: 1400,
  serviceFeeCents: 140,
  totalCents: 1540,
};

describe('Tab closing (e2e)', () => {
  let app: INestApplication;
  let fx: Fixture;
  let token: string;
  let adminToken: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb();
    fx = await seedFixture();
    token = await loginAs(app, fx.a.employee.email);
    adminToken = await loginAs(app, fx.a.admin.email);
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  /** Sem `body`, a requisição vai sem corpo. */
  const close = (tabId: string, body?: object, bearer = token) => {
    const req = request(app.getHttpServer())
      .post(`/tabs/${tabId}/close`)
      .set('Authorization', `Bearer ${bearer}`);
    return body === undefined ? req : req.send(body);
  };

  const addItems = (tabId: string, items: object[], bearer = token) =>
    request(app.getHttpServer())
      .post(`/tabs/${tabId}/items`)
      .set('Authorization', `Bearer ${bearer}`)
      .send({ items });

  const get = (path: string) =>
    request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${token}`);

  /** Comanda aberta com uma linha de `quantity` cocas lançada pela API. */
  const tabWithCokes = async (quantity: number, number = 1) => {
    const tab = await createTab(fx, { number });
    const res = await addItems(tab.id, [
      { productId: fx.a.products.coke, quantity },
    ]).expect(201);
    return { tab, itemId: res.body.items[0].id as string };
  };

  const tabRow = (id: string) =>
    testPrisma.tab.findUniqueOrThrow({ where: { id } });

  /** Σ quantity × unitPriceCents dos itens não cancelados, direto do banco. */
  const activeSubtotal = async (tabId: string) => {
    const items = await testPrisma.tabItem.findMany({
      where: { tabId, canceledAt: null },
    });
    return items.reduce(
      (sum, item) => sum + item.quantity * item.unitPriceCents,
      0,
    );
  };

  const expectStillOpen = async (tabId: string) => {
    expect(await tabRow(tabId)).toMatchObject({
      status: 'OPEN',
      closedAt: null,
      closedById: null,
      subtotalCents: null,
      serviceFeeCents: null,
      totalCents: null,
    });
  };

  describe('POST /tabs/:id/close', () => {
    it('exige login', async () => {
      const { tab } = await tabWithCokes(2);
      await request(app.getHttpServer())
        .post(`/tabs/${tab.id}/close`)
        .expect(401);
      await expectStillOpen(tab.id);
    });

    it('fecha e congela os totais com taxa', async () => {
      const { tab } = await tabWithCokes(2);

      const before = Date.now();
      // Sem corpo: a taxa entra (padrão `includeServiceFee: true`).
      const res = await close(tab.id).expect(200);
      const after = Date.now();

      expect(res.body).toMatchObject({
        id: tab.id,
        status: 'CLOSED',
        closedBy: { id: fx.a.employee.id, name: 'Garçom A' },
        activeItemCount: 1,
        totals: TWO_COKES_TOTALS,
      });
      const closedAt = Date.parse(res.body.closedAt);
      expect(closedAt).toBeGreaterThanOrEqual(before);
      expect(closedAt).toBeLessThanOrEqual(after);
      expect(await tabRow(tab.id)).toMatchObject({
        status: 'CLOSED',
        closedById: fx.a.employee.id,
        ...TWO_COKES_TOTALS,
      });

      // Mudar a taxa do restaurante não recalcula a comanda fechada.
      await testPrisma.restaurant.update({
        where: { id: fx.a.id },
        data: { serviceFeePercent: 0 },
      });
      expect((await get(`/tabs/${tab.id}`).expect(200)).body).toEqual(res.body);
      const history = await get('/tabs?status=CLOSED').expect(200);
      expect(history.body.items).toEqual([
        expect.objectContaining({ id: tab.id, totals: TWO_COKES_TOTALS }),
      ]);
    });

    it('corpo vazio e includeServiceFee true também cobram a taxa', async () => {
      const bodies = [{}, { includeServiceFee: true }];
      for (const [i, body] of bodies.entries()) {
        const { tab } = await tabWithCokes(2, i + 1);
        const res = await close(tab.id, body).expect(200);
        expect(res.body.totals).toEqual(TWO_COKES_TOTALS);
      }
    });

    it('includeServiceFee false zera a taxa', async () => {
      const { tab } = await tabWithCokes(2);

      // O ADMIN (caixa) também fecha (D1).
      const res = await close(
        tab.id,
        { includeServiceFee: false },
        adminToken,
      ).expect(200);

      const totals = {
        subtotalCents: 1400,
        serviceFeeCents: 0,
        totalCents: 1400,
      };
      expect(res.body).toMatchObject({
        status: 'CLOSED',
        closedBy: { id: fx.a.admin.id, name: 'Dona A' },
        totals,
      });
      expect(await tabRow(tab.id)).toMatchObject({
        status: 'CLOSED',
        closedById: fx.a.admin.id,
        ...totals,
      });
    });

    it('409 TAB_EMPTY sem itens ativos (inclui o caso de todos os itens cancelados)', async () => {
      const empty = await createTab(fx, { number: 1 });
      const { tab: allCanceled, itemId } = await tabWithCokes(2, 2);
      await request(app.getHttpServer())
        .post(`/tabs/${allCanceled.id}/items/${itemId}/cancel`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Cliente desistiu' })
        .expect(200);

      for (const tab of [empty, allCanceled]) {
        const res = await close(tab.id).expect(409);
        expect(res.body).toMatchObject({ statusCode: 409, code: 'TAB_EMPTY' });
        await expectStillOpen(tab.id);
      }
    });

    it('fechar de novo devolve 200 com os mesmos totais', async () => {
      const { tab } = await tabWithCokes(2);
      const first = await close(tab.id).expect(200);
      const row = await tabRow(tab.id);

      // Outro usuário, pedindo sem taxa: nada é recalculado nem regravado.
      const second = await close(
        tab.id,
        { includeServiceFee: false },
        adminToken,
      ).expect(200);

      expect(second.body).toEqual(first.body);
      expect(second.body.totals).toEqual(TWO_COKES_TOTALS);
      expect(await tabRow(tab.id)).toEqual(row);
    });

    it('409 TAB_NOT_OPEN para comanda cancelada', async () => {
      const { tab: withItems } = await tabWithCokes(2, 1);
      const empty = await createTab(fx, { number: 2 });
      // O ADMIN cancela comanda com itens ativos (D3).
      await testPrisma.tab.updateMany({
        where: { id: { in: [withItems.id, empty.id] } },
        data: {
          status: 'CANCELED',
          closedAt: new Date(),
          closedById: fx.a.admin.id,
          cancelReason: 'Lançada por engano',
        },
      });

      // Sem item ativo continua TAB_NOT_OPEN (não TAB_EMPTY).
      for (const tab of [withItems, empty]) {
        const before = await tabRow(tab.id);
        const res = await close(tab.id).expect(409);
        expect(res.body).toMatchObject({
          statusCode: 409,
          code: 'TAB_NOT_OPEN',
        });
        expect(await tabRow(tab.id)).toEqual(before);
      }
    });

    it('404 TAB_NOT_FOUND para comanda de B (aberta ou fechada) ou inexistente', async () => {
      const tokenB = await loginAs(app, fx.b.admin.email);
      const openB = await createTab(fx, {
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 1,
      });
      const closedB = await createTab(fx, {
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 2,
      });
      for (const tab of [openB, closedB]) {
        await addItems(
          tab.id,
          [{ productId: fx.b.products.coke, quantity: 1 }],
          tokenB,
        ).expect(201);
      }
      await close(closedB.id, undefined, tokenB).expect(200);

      for (const id of [openB.id, closedB.id, uuidv7()]) {
        const res = await close(id).expect(404);
        expect(res.body).toMatchObject({
          statusCode: 404,
          code: 'TAB_NOT_FOUND',
        });
      }
      await expectStillOpen(openB.id);
    });

    it('400 para includeServiceFee inválido ou id inválido', async () => {
      const { tab } = await tabWithCokes(2);

      for (const body of [
        { includeServiceFee: 'nao' },
        { includeServiceFee: null },
        { includeServiceFee: 0 },
      ]) {
        const res = await close(tab.id, body).expect(400);
        expect(res.body.code).toBeUndefined();
      }
      await close('nao-e-uuid').expect(400);
      await expectStillOpen(tab.id);
    });

    it('itens lançados em paralelo ao fechamento nunca ficam fora do total', async () => {
      for (let round = 1; round <= 5; round++) {
        // Já tem item: o fechamento nunca é TAB_EMPTY, ganhe quem ganhar.
        const { tab } = await tabWithCokes(1, round);
        const itemId = uuidv7();

        const [added, closed] = await Promise.all([
          addItems(tab.id, [
            { id: itemId, productId: fx.a.products.steak, quantity: 1 },
          ]),
          close(tab.id),
        ]);

        expect(closed.status).toBe(200);
        const subtotal = await activeSubtotal(tab.id);
        expect(closed.body.totals.subtotalCents).toBe(subtotal);
        expect((await tabRow(tab.id)).subtotalCents).toBe(subtotal);

        const launched = await testPrisma.tabItem.count({
          where: { id: itemId },
        });
        if (added.status === 201) {
          expect(launched).toBe(1);
          expect(subtotal).toBe(700 + 5800);
        } else {
          expect(added.status).toBe(409);
          expect(added.body.code).toBe('TAB_NOT_OPEN');
          expect(launched).toBe(0);
          expect(subtotal).toBe(700);
        }
      }
    });

    it('fechamento que espera um lançamento em andamento inclui os itens dele', async () => {
      const { tab } = await tabWithCokes(1);
      // Lançamento ainda sem commit, com a comanda travada (como em `POST /items`).
      const holder = await holdTransaction(async (tx) => {
        await lockOpenTab(tx, fx.a.id, tab.id);
        await tx.tabItem.create({
          data: {
            restaurantId: fx.a.id,
            tabId: tab.id,
            productId: fx.a.products.steak,
            quantity: 1,
            unitPriceCents: 5800,
            createdById: fx.a.employee.id,
          },
        });
      });

      // `.then` dispara a requisição sem esperar a resposta.
      const response = close(tab.id).then((res) => res);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;

      expect(res.status).toBe(200);
      // 700 + 5800 = 6500; taxa de 10% = 650.
      expect(res.body.totals).toEqual({
        subtotalCents: 6500,
        serviceFeeCents: 650,
        totalCents: 7150,
      });
      expect(res.body.activeItemCount).toBe(2);
    });

    it('lançamento que espera um fechamento em andamento recebe 409 e não lança nada', async () => {
      const { tab } = await tabWithCokes(1);
      const itemId = uuidv7();
      const holder = await holdTransaction((tx) =>
        lockOpenTab(tx, fx.a.id, tab.id),
      );

      // Fila da trava: primeiro o fechamento, depois o lançamento.
      const closing = close(tab.id).then((res) => res);
      await holder.waitUntilBlocking(1);
      const adding = addItems(tab.id, [
        { id: itemId, productId: fx.a.products.steak, quantity: 1 },
      ]).then((res) => res);
      await holder.waitUntilBlocking(2);
      await holder.commit();
      const [closed, added] = await Promise.all([closing, adding]);

      expect(closed.status).toBe(200);
      expect(closed.body.totals).toEqual({
        subtotalCents: 700,
        serviceFeeCents: 70,
        totalCents: 770,
      });
      expect(added.status).toBe(409);
      expect(added.body.code).toBe('TAB_NOT_OPEN');
      expect(await testPrisma.tabItem.count({ where: { id: itemId } })).toBe(0);
    });

    it('dois fechamentos simultâneos: o segundo devolve 200 com os totais do primeiro', async () => {
      const { tab } = await tabWithCokes(2);
      const holder = await holdTransaction((tx) =>
        lockOpenTab(tx, fx.a.id, tab.id),
      );

      // Os dois passam pela checagem de "já fechada" e ficam na fila da trava.
      const first = close(tab.id).then((res) => res);
      await holder.waitUntilBlocking(1);
      const second = close(
        tab.id,
        { includeServiceFee: false },
        adminToken,
      ).then((res) => res);
      await holder.waitUntilBlocking(2);
      await holder.commit();
      const results = await Promise.all([first, second]);

      expect(results.map((res) => res.status)).toEqual([200, 200]);
      expect(results[0].body).toMatchObject({
        closedBy: { id: fx.a.employee.id },
        totals: TWO_COKES_TOTALS,
      });
      expect(results[1].body).toEqual(results[0].body);
    });
  });

  describe('POST /tabs/:id/cancel', () => {
    const cancel = (
      tabId: string,
      body: object = { reason: 'Cliente foi embora' },
      bearer = token,
    ) =>
      request(app.getHttpServer())
        .post(`/tabs/${tabId}/cancel`)
        .set('Authorization', `Bearer ${bearer}`)
        .send(body);

    it('exige login', async () => {
      const tab = await createTab(fx, { number: 1 });
      await request(app.getHttpServer())
        .post(`/tabs/${tab.id}/cancel`)
        .send({ reason: 'Cliente foi embora' })
        .expect(401);
    });

    it('garçom cancela comanda vazia com motivo e o número fica livre', async () => {
      const tab = await createTab(fx, { number: 7 });

      const res = await cancel(tab.id, {
        reason: '  Cliente foi embora  ',
      }).expect(200);

      expect(res.body).toMatchObject({
        status: 'CANCELED',
        cancelReason: 'Cliente foi embora',
        closedBy: { id: fx.a.employee.id, name: 'Garçom A' },
        totals: { subtotalCents: 0, serviceFeeCents: 0, totalCents: 0 },
      });
      expect(await tabRow(tab.id)).toMatchObject({
        status: 'CANCELED',
        closedById: fx.a.employee.id,
        cancelReason: 'Cliente foi embora',
      });
      expect(await tabRow(tab.id)).toHaveProperty('closedAt', expect.any(Date));

      const reopened = await request(app.getHttpServer())
        .post('/tabs')
        .set('Authorization', `Bearer ${token}`)
        .send({ number: 7 })
        .expect(201);
      expect(reopened.body.number).toBe(7);
    });

    it('garçom recebe 403 TAB_HAS_ITEMS com item ativo; ADMIN cancela a mesma comanda', async () => {
      const { tab, itemId } = await tabWithCokes(2);

      const denied = await cancel(tab.id).expect(403);
      expect(denied.body).toMatchObject({
        statusCode: 403,
        code: 'TAB_HAS_ITEMS',
      });
      await expectStillOpen(tab.id);

      const res = await cancel(
        tab.id,
        { reason: 'Pedido lançado por engano' },
        adminToken,
      ).expect(200);
      expect(res.body).toMatchObject({
        status: 'CANCELED',
        closedBy: { id: fx.a.admin.id },
        totals: { subtotalCents: 0, serviceFeeCents: 0, totalCents: 0 },
      });
      expect(
        (await testPrisma.tabItem.findUniqueOrThrow({ where: { id: itemId } }))
          .canceledAt,
      ).toBeNull();
    });

    it('garçom cancela comanda cujos itens já foram todos cancelados', async () => {
      const { tab, itemId } = await tabWithCokes(1);
      await request(app.getHttpServer())
        .post(`/tabs/${tab.id}/items/${itemId}/cancel`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Errei o pedido' })
        .expect(200);

      await cancel(tab.id).expect(200);
    });

    it('cancelar de novo devolve 200 sem mudar motivo nem autor', async () => {
      const tab = await createTab(fx, { number: 1 });
      const first = await cancel(tab.id).expect(200);
      const second = await cancel(
        tab.id,
        { reason: 'Outro motivo' },
        adminToken,
      ).expect(200);
      expect(second.body).toEqual(first.body);
      expect(await tabRow(tab.id)).toMatchObject({
        cancelReason: 'Cliente foi embora',
        closedById: fx.a.employee.id,
      });
    });

    it('dois cancelamentos simultâneos: o segundo devolve 200', async () => {
      const tab = await createTab(fx, { number: 1 });
      const holder = await holdTransaction((tx) =>
        lockOpenTab(tx, fx.a.id, tab.id),
      );

      const first = cancel(tab.id).then((res) => res);
      await holder.waitUntilBlocking(1);
      const second = cancel(
        tab.id,
        { reason: 'Outro motivo' },
        adminToken,
      ).then((res) => res);
      await holder.waitUntilBlocking(2);
      await holder.commit();
      const results = await Promise.all([first, second]);

      expect(results.map((res) => res.status)).toEqual([200, 200]);
      expect(results[1].body).toEqual(results[0].body);
    });

    it('409 TAB_NOT_OPEN para comanda fechada, sem alterar nada', async () => {
      const { tab } = await tabWithCokes(1);
      await close(tab.id).expect(200);
      const before = await tabRow(tab.id);

      const res = await cancel(tab.id, undefined, adminToken).expect(409);
      expect(res.body).toMatchObject({ statusCode: 409, code: 'TAB_NOT_OPEN' });
      expect(await tabRow(tab.id)).toEqual(before);
    });

    it('fechar comanda cancelada devolve 409 TAB_NOT_OPEN', async () => {
      const tab = await createTab(fx, { number: 1 });
      await cancel(tab.id).expect(200);
      const res = await close(tab.id).expect(409);
      expect(res.body.code).toBe('TAB_NOT_OPEN');
    });

    it('404 TAB_NOT_FOUND para comanda de B ou inexistente', async () => {
      const openB = await createTab(fx, {
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 1,
      });
      for (const id of [openB.id, uuidv7()]) {
        const res = await cancel(id).expect(404);
        expect(res.body).toMatchObject({
          statusCode: 404,
          code: 'TAB_NOT_FOUND',
        });
      }
      await expectStillOpen(openB.id);
    });

    it('400 para motivo ausente, curto, longo ou id inválido', async () => {
      const tab = await createTab(fx, { number: 1 });
      for (const body of [
        {},
        { reason: 'ab' },
        { reason: '   ' },
        { reason: 'x'.repeat(201) },
      ]) {
        await cancel(tab.id, body).expect(400);
      }
      await cancel('nao-e-uuid').expect(400);
      await expectStillOpen(tab.id);
    });
  });
});
