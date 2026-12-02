import { randomUUID } from 'node:crypto';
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

/** `n` ids UUID v7 em ordem decrescente (ordenar por `id` inverteria a ordem). */
const descendingIds = (n: number) =>
  Array.from({ length: n }, () => uuidv7())
    .sort()
    .reverse();

/** `createdAt` é o horário real do lançamento, entre `before` e `after` (ms). */
const expectLaunchedBetween = (
  createdAt: string,
  before: number,
  after: number,
) => {
  const launchedAt = Date.parse(createdAt);
  expect(launchedAt).toBeGreaterThanOrEqual(before);
  expect(launchedAt).toBeLessThanOrEqual(after);
};

describe('Tab items (e2e)', () => {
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

  const closeTab = (id: string) =>
    testPrisma.tab.update({
      where: { id },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedById: fx.a.admin.id,
      },
    });

  const deactivate = (productId: string) =>
    testPrisma.product.update({
      where: { id: productId },
      data: { isActive: false },
    });

  const post = (tabId: string, body: object, bearer = token) =>
    request(app.getHttpServer())
      .post(`/tabs/${tabId}/items`)
      .set('Authorization', `Bearer ${bearer}`)
      .send(body);

  const addItems = (tabId: string, items: object[], bearer = token) =>
    post(tabId, { items }, bearer);

  const get = (tabId: string) =>
    request(app.getHttpServer())
      .get(`/tabs/${tabId}`)
      .set('Authorization', `Bearer ${token}`);

  const itemIds = (body: { items: { id: string }[] }) =>
    body.items.map((item) => item.id);

  describe('POST /tabs/:id/items', () => {
    it('exige login', async () => {
      const tab = await createTab(fx, { number: 1 });
      await request(app.getHttpServer())
        .post(`/tabs/${tab.id}/items`)
        .send({ items: [{ productId: fx.a.products.coke, quantity: 1 }] })
        .expect(401);
    });

    it('lança lote com preço do momento', async () => {
      const tab = await createTab(fx, { number: 1 });

      const before = Date.now();
      const res = await addItems(tab.id, [
        { productId: fx.a.products.coke, quantity: 2 },
        { productId: fx.a.products.steak, quantity: 1, notes: '  ao ponto  ' },
      ]).expect(201);
      const after = Date.now();

      const createdBy = { id: fx.a.employee.id, name: 'Garçom A' };
      expect(res.body).toMatchObject({
        id: tab.id,
        status: 'OPEN',
        activeItemCount: 2,
        // 2 × 700 + 5800 = 7200; taxa de 10% = 720.
        totals: { subtotalCents: 7200, serviceFeeCents: 720, totalCents: 7920 },
      });
      expect(res.body.items).toEqual([
        {
          id: expect.any(String),
          productId: fx.a.products.coke,
          productName: 'Coca',
          quantity: 2,
          unitPriceCents: 700,
          totalCents: 1400,
          notes: null,
          createdAt: expect.any(String),
          createdBy,
          canceledAt: null,
          canceledBy: null,
          cancelReason: null,
        },
        {
          id: expect.any(String),
          productId: fx.a.products.steak,
          productName: 'Filé',
          quantity: 1,
          unitPriceCents: 5800,
          totalCents: 5800,
          notes: 'ao ponto',
          createdAt: expect.any(String),
          createdBy,
          canceledAt: null,
          canceledBy: null,
          cancelReason: null,
        },
      ]);

      for (const item of res.body.items) {
        expectLaunchedBetween(item.createdAt, before, after);
      }

      const rows = await testPrisma.tabItem.findMany({
        where: { tabId: tab.id },
      });
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(row.restaurantId).toBe(fx.a.id);
        expect(row.createdById).toBe(fx.a.employee.id);
      }

      // Mudar o preço no cardápio não altera o que já foi lançado.
      await testPrisma.product.update({
        where: { id: fx.a.products.coke },
        data: { priceCents: 900 },
      });
      const repriced = await get(tab.id).expect(200);
      expect(repriced.body.items[0].unitPriceCents).toBe(700);
      expect(repriced.body.totals.subtotalCents).toBe(7200);
    });

    it('devolve os itens do lote na ordem do pedido', async () => {
      const tab = await createTab(fx, { number: 1 });
      const ids = descendingIds(3);

      const res = await addItems(tab.id, [
        { id: ids[0], productId: fx.a.products.steak, quantity: 1 },
        { id: ids[1], productId: fx.a.products.juice, quantity: 1 },
        { id: ids[2], productId: fx.a.products.coke, quantity: 1 },
      ]).expect(201);

      expect(itemIds(res.body)).toEqual(ids);
      expect(
        res.body.items.map((item: { productId: string }) => item.productId),
      ).toEqual([fx.a.products.steak, fx.a.products.juice, fx.a.products.coke]);
      expect((await get(tab.id).expect(200)).body).toEqual(res.body);
    });

    it('lança lote com 50 itens, na ordem do pedido', async () => {
      const tab = await createTab(fx, { number: 1 });
      const ids = descendingIds(50);

      const res = await addItems(
        tab.id,
        ids.map((id, index) => ({
          id,
          productId: fx.a.products.juice,
          quantity: index + 1,
        })),
      ).expect(201);

      expect(itemIds(res.body)).toEqual(ids);
      expect(await testPrisma.tabItem.count()).toBe(50);
    });

    it('lote novo vem depois dos itens já lançados, mesmo se outro servidor tem o relógio adiantado', async () => {
      const tab = await createTab(fx, { number: 1 });
      // Item lançado por um servidor com o relógio uma hora à frente.
      const ahead = await testPrisma.tabItem.create({
        data: {
          restaurantId: fx.a.id,
          tabId: tab.id,
          productId: fx.a.products.coke,
          quantity: 1,
          unitPriceCents: 700,
          createdById: fx.a.employee.id,
          createdAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const ids = descendingIds(2);

      const before = Date.now();
      const res = await addItems(tab.id, [
        { id: ids[0], productId: fx.a.products.steak, quantity: 1 },
        { id: ids[1], productId: fx.a.products.juice, quantity: 1 },
      ]).expect(201);
      const after = Date.now();

      expect(itemIds(res.body)).toEqual([ahead.id, ...ids]);
      // A ordem não depende do `createdAt`, que continua sendo o horário real.
      for (const item of res.body.items.slice(1)) {
        expectLaunchedBetween(item.createdAt, before, after);
      }
    });

    it('seq é bigint (com sequência bigint) e não vai para a API', async () => {
      const columns = await testPrisma.$queryRaw<{ data_type: string }[]>`
        SELECT data_type FROM information_schema.columns
        WHERE table_name = 'tab_items' AND column_name = 'seq'`;
      expect(columns).toEqual([{ data_type: 'bigint' }]);
      const sequences = await testPrisma.$queryRaw<{ data_type: string }[]>`
        SELECT data_type::text FROM pg_sequences
        WHERE sequencename = 'tab_items_seq_seq'`;
      expect(sequences).toEqual([{ data_type: 'bigint' }]);

      const tab = await createTab(fx, { number: 1 });
      const res = await addItems(tab.id, [
        { productId: fx.a.products.coke, quantity: 1 },
      ]).expect(201);
      expect(res.body.items[0]).not.toHaveProperty('seq');
      const detail = await get(tab.id).expect(200);
      expect(detail.body.items[0]).not.toHaveProperty('seq');
    });

    it('422 PRODUCT_UNAVAILABLE lista os produtos inativos e de outro restaurante, sem lançar nada', async () => {
      const tab = await createTab(fx, { number: 1 });

      const res = await addItems(tab.id, [
        { productId: fx.a.products.coke, quantity: 1 },
        { productId: fx.a.products.retired, quantity: 1 },
        { productId: fx.b.products.coke, quantity: 2 },
        { productId: fx.a.products.retired, quantity: 3, notes: 'outra' },
      ]).expect(422);

      expect(res.body).toEqual({
        statusCode: 422,
        code: 'PRODUCT_UNAVAILABLE',
        message: expect.any(String),
        error: 'Unprocessable Entity',
        productIds: [fx.a.products.retired, fx.b.products.coke],
      });
      expect(await testPrisma.tabItem.count()).toBe(0);
    });

    it('422 PRODUCT_UNAVAILABLE para produto inexistente', async () => {
      const tab = await createTab(fx, { number: 1 });
      const missing = uuidv7();

      const res = await addItems(tab.id, [
        { productId: missing, quantity: 1 },
      ]).expect(422);

      expect(res.body).toMatchObject({
        code: 'PRODUCT_UNAVAILABLE',
        productIds: [missing],
      });
      expect(await testPrisma.tabItem.count()).toBe(0);
    });

    it('retry com os mesmos ids não duplica', async () => {
      const tab = await createTab(fx, { number: 1 });
      const items = [
        { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 },
        { id: uuidv7(), productId: fx.a.products.steak, quantity: 1 },
      ];

      const first = await addItems(tab.id, items).expect(201);
      const second = await addItems(tab.id, items).expect(201);

      expect(second.body).toEqual(first.body);
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('reenvio ignora os ids já lançados (sem alterá-los) e lança só os novos', async () => {
      const tab = await createTab(fx, { number: 1 });
      const sent = { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 };
      await addItems(tab.id, [sent]).expect(201);
      const added = {
        id: uuidv7(),
        productId: fx.a.products.juice,
        quantity: 1,
      };

      const res = await addItems(tab.id, [
        { ...sent, quantity: 5, notes: 'mudou' },
        added,
      ]).expect(201);

      expect(res.body.items).toMatchObject([
        { id: sent.id, quantity: 2, notes: null },
        { id: added.id, quantity: 1 },
      ]);
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('reenvio depois de a comanda fechar devolve 201 com os mesmos itens', async () => {
      const tab = await createTab(fx, { number: 1 });
      const items = [
        { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 },
        { id: uuidv7(), productId: fx.a.products.steak, quantity: 1 },
      ];
      const first = await addItems(tab.id, items).expect(201);
      await closeTab(tab.id);

      const res = await addItems(tab.id, items).expect(201);

      expect(res.body.status).toBe('CLOSED');
      expect(res.body.items).toEqual(first.body.items);
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('reenvio depois de o produto ser desativado devolve 201 sem duplicar', async () => {
      const tab = await createTab(fx, { number: 1 });
      const items = [
        { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 },
        { id: uuidv7(), productId: fx.a.products.steak, quantity: 1 },
      ];
      const first = await addItems(tab.id, items).expect(201);
      await deactivate(fx.a.products.coke);

      const res = await addItems(tab.id, items).expect(201);

      expect(res.body).toEqual(first.body);
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('reenvio parcial: só os itens novos precisam de produto disponível', async () => {
      const tab = await createTab(fx, { number: 1 });
      const sent = { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 };
      await addItems(tab.id, [sent]).expect(201);
      await deactivate(fx.a.products.coke);

      const unavailable = await addItems(tab.id, [
        sent,
        { productId: fx.a.products.retired, quantity: 1 },
      ]).expect(422);
      expect(unavailable.body.productIds).toEqual([fx.a.products.retired]);

      const added = {
        id: uuidv7(),
        productId: fx.a.products.juice,
        quantity: 1,
      };
      const res = await addItems(tab.id, [sent, added]).expect(201);

      expect(itemIds(res.body)).toEqual([sent.id, added.id]);
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('reenvio parcial em comanda fechada: 409 TAB_NOT_OPEN', async () => {
      const tab = await createTab(fx, { number: 1 });
      const sent = { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 };
      await addItems(tab.id, [sent]).expect(201);
      await closeTab(tab.id);

      const res = await addItems(tab.id, [
        sent,
        { productId: fx.a.products.juice, quantity: 1 },
      ]).expect(409);

      expect(res.body.code).toBe('TAB_NOT_OPEN');
      expect(await testPrisma.tabItem.count()).toBe(1);
    });

    it('retry simultâneo com os mesmos ids não duplica', async () => {
      const tab = await createTab(fx, { number: 1 });
      const items = [
        { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 },
        { id: uuidv7(), productId: fx.a.products.steak, quantity: 1 },
      ];

      // Com a comanda travada, as duas requisições passam pela busca do reenvio
      // (nada lançado ainda) e ficam na fila da trava.
      const holder = await holdTransaction((tx) =>
        lockOpenTab(tx, fx.a.id, tab.id),
      );
      // `.then` dispara a requisição sem esperar a resposta.
      const first = addItems(tab.id, items).then((res) => res);
      const second = addItems(tab.id, items).then((res) => res);
      await holder.waitUntilBlocking(2);
      await holder.commit();
      const results = await Promise.all([first, second]);

      expect(results.map((r) => r.status)).toEqual([201, 201]);
      expect(results[1].body).toEqual(results[0].body);
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('retry que espera um fechamento atrás do lançamento original devolve 201 sem duplicar', async () => {
      const tab = await createTab(fx, { number: 1 });
      const items = [
        { id: uuidv7(), productId: fx.a.products.coke, quantity: 2 },
        { id: uuidv7(), productId: fx.a.products.steak, quantity: 1 },
      ];
      const adminToken = await loginAs(app, fx.a.admin.email);

      // Lançamento original em andamento: trava a comanda e grava os itens, sem commit.
      const holder = await holdTransaction(async (tx) => {
        await lockOpenTab(tx, fx.a.id, tab.id);
        await tx.tabItem.createMany({
          data: items.map((item) => ({
            ...item,
            restaurantId: fx.a.id,
            tabId: tab.id,
            unitPriceCents: 700,
            createdById: fx.a.employee.id,
          })),
        });
      });
      // Fila da trava: primeiro o fechamento, depois o retry (cuja busca do
      // reenvio não vê os itens ainda sem commit).
      const closing = request(app.getHttpServer())
        .post(`/tabs/${tab.id}/close`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .then((res) => res);
      await holder.waitUntilBlocking(1);
      const retry = addItems(tab.id, items).then((res) => res);
      await holder.waitUntilBlocking(2);
      await holder.commit();
      const [closed, retried] = await Promise.all([closing, retry]);

      expect(closed.status).toBe(200);
      expect(retried.status).toBe(201);
      expect(retried.body.status).toBe('CLOSED');
      expect(itemIds(retried.body)).toEqual(items.map((item) => item.id));
      expect(await testPrisma.tabItem.count()).toBe(2);
    });

    it('409 ID_CONFLICT com id de item de outra comanda', async () => {
      const tab = await createTab(fx, { number: 1 });
      const otherTab = await createTab(fx, { number: 2 });
      const tabB = await createTab(fx, {
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 1,
      });
      const tokenB = await loginAs(app, fx.b.admin.email);
      const idInA = uuidv7();
      const idInB = uuidv7();
      await addItems(otherTab.id, [
        { id: idInA, productId: fx.a.products.coke, quantity: 1 },
      ]).expect(201);
      await addItems(
        tabB.id,
        [{ id: idInB, productId: fx.b.products.coke, quantity: 1 }],
        tokenB,
      ).expect(201);

      for (const id of [idInA, idInB]) {
        // Lote misto e lote só com o id alheio (que não é reenvio nesta comanda).
        for (const items of [
          [
            { productId: fx.a.products.steak, quantity: 1 },
            { id, productId: fx.a.products.coke, quantity: 1 },
          ],
          [{ id, productId: fx.a.products.coke, quantity: 1 }],
        ]) {
          const res = await addItems(tab.id, items).expect(409);
          expect(res.body).toMatchObject({
            statusCode: 409,
            code: 'ID_CONFLICT',
          });
        }
      }
      expect(await testPrisma.tabItem.count({ where: { tabId: tab.id } })).toBe(
        0,
      );
    });

    it('409 ID_CONFLICT quando outra comanda grava o mesmo id durante o lançamento', async () => {
      const tab = await createTab(fx, { number: 1 });
      const otherTab = await createTab(fx, { number: 2 });
      const id = uuidv7();
      const holder = await holdTransaction((tx) =>
        tx.tabItem.create({
          data: {
            id,
            restaurantId: fx.a.id,
            tabId: otherTab.id,
            productId: fx.a.products.coke,
            quantity: 1,
            unitPriceCents: 700,
            createdById: fx.a.employee.id,
          },
        }),
      );

      // `.then` dispara a requisição sem esperar a resposta.
      const response = addItems(tab.id, [
        { id, productId: fx.a.products.steak, quantity: 1 },
      ]).then((res) => res);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ statusCode: 409, code: 'ID_CONFLICT' });
      expect(await testPrisma.tabItem.count({ where: { tabId: tab.id } })).toBe(
        0,
      );
    });

    it('409 TAB_NOT_OPEN em comanda fechada ou cancelada', async () => {
      const closed = await createTab(fx, {
        number: 1,
        status: 'CLOSED',
        closedAt: new Date(),
      });
      const canceled = await createTab(fx, {
        number: 2,
        status: 'CANCELED',
        closedAt: new Date(),
      });

      for (const tab of [closed, canceled]) {
        const res = await addItems(tab.id, [
          { productId: fx.a.products.coke, quantity: 1 },
        ]).expect(409);
        expect(res.body).toMatchObject({
          statusCode: 409,
          code: 'TAB_NOT_OPEN',
        });
      }
      expect(await testPrisma.tabItem.count()).toBe(0);
    });

    it('404 TAB_NOT_FOUND para comanda de B ou inexistente', async () => {
      const tabB = await createTab(fx, {
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 1,
      });

      const itemB = {
        id: uuidv7(),
        productId: fx.b.products.coke,
        quantity: 1,
      };
      const tokenB = await loginAs(app, fx.b.admin.email);
      await addItems(tabB.id, [itemB], tokenB).expect(201);

      const cases: [string, object[]][] = [
        [tabB.id, [{ productId: fx.b.products.coke, quantity: 1 }]],
        // Reenvio com os ids da comanda de B não a revela.
        [tabB.id, [itemB]],
        [uuidv7(), [{ productId: fx.a.products.coke, quantity: 1 }]],
      ];
      for (const [tabId, items] of cases) {
        const res = await addItems(tabId, items).expect(404);
        expect(res.body).toMatchObject({
          statusCode: 404,
          code: 'TAB_NOT_FOUND',
        });
      }
      expect(await testPrisma.tabItem.count()).toBe(1);
    });

    it('400 para quantity 0, lote vazio, lote com 51 itens e demais campos inválidos', async () => {
      const tab = await createTab(fx, { number: 1 });
      const item = { productId: fx.a.products.coke, quantity: 1 };
      const repeated = uuidv7();

      for (const body of [
        { items: [{ ...item, quantity: 0 }] },
        { items: [] },
        { items: Array.from({ length: 51 }, () => item) },
        { items: [{ ...item, quantity: 100 }] },
        { items: [{ ...item, quantity: 1.5 }] },
        { items: [{ ...item, notes: '   ' }] },
        { items: [{ ...item, notes: 'x'.repeat(141) }] },
        { items: [{ ...item, productId: 'nao-e-uuid' }] },
        { items: [{ ...item, id: randomUUID() }] },
        {
          items: [
            { ...item, id: repeated },
            { ...item, id: repeated },
          ],
        },
        {},
      ]) {
        const res = await post(tab.id, body).expect(400);
        expect(res.body.code).toBeUndefined();
      }
      await addItems('nao-e-uuid', [item]).expect(400);
      expect(await testPrisma.tabItem.count()).toBe(0);
    });
  });

  describe('POST /tabs/:id/items/:itemId/cancel', () => {
    const cancel = (
      tabId: string,
      itemId: string,
      body: object = { reason: 'Cliente desistiu' },
      bearer = token,
    ) =>
      request(app.getHttpServer())
        .post(`/tabs/${tabId}/items/${itemId}/cancel`)
        .set('Authorization', `Bearer ${bearer}`)
        .send(body);

    /** Comanda com uma Coca (700) e um bife (5800); devolve os ids. */
    const launch = async (number = 1) => {
      const tab = await createTab(fx, { number });
      const res = await addItems(tab.id, [
        { productId: fx.a.products.coke, quantity: 1 },
        { productId: fx.a.products.steak, quantity: 1 },
      ]).expect(201);
      return {
        tabId: tab.id,
        cokeId: res.body.items[0].id as string,
        steakId: res.body.items[1].id as string,
      };
    };

    const age = (itemId: string, ms: number) =>
      testPrisma.tabItem.update({
        where: { id: itemId },
        data: { createdAt: new Date(Date.now() - ms) },
      });

    it('exige login', async () => {
      const { tabId, cokeId } = await launch();
      await request(app.getHttpServer())
        .post(`/tabs/${tabId}/items/${cokeId}/cancel`)
        .send({ reason: 'Cliente desistiu' })
        .expect(401);
    });

    it('garçom cancela item recente com motivo', async () => {
      const { tabId, steakId } = await launch();

      const res = await cancel(tabId, steakId, {
        reason: '  Veio errado  ',
      }).expect(200);

      const item = res.body.items.find((i: { id: string }) => i.id === steakId);
      expect(item).toMatchObject({
        canceledAt: expect.any(String),
        canceledBy: { id: fx.a.employee.id, name: 'Garçom A' },
        cancelReason: 'Veio errado',
      });
      expect(res.body.activeItemCount).toBe(1);
      expect(res.body.totals.subtotalCents).toBe(700);
    });

    it('garçom recebe 403 CANCEL_WINDOW_EXPIRED depois de 5 min; ADMIN cancela', async () => {
      const { tabId, steakId } = await launch();
      await age(steakId, 5 * 60_000 + 1000);

      const denied = await cancel(tabId, steakId).expect(403);
      expect(denied.body.code).toBe('CANCEL_WINDOW_EXPIRED');
      expect(
        (await testPrisma.tabItem.findUniqueOrThrow({ where: { id: steakId } }))
          .canceledAt,
      ).toBeNull();

      const adminToken = await loginAs(app, fx.a.admin.email);
      const res = await cancel(
        tabId,
        steakId,
        { reason: 'Autorizado' },
        adminToken,
      ).expect(200);
      expect(
        res.body.items.find((i: { id: string }) => i.id === steakId),
      ).toMatchObject({
        canceledBy: { id: fx.a.admin.id },
        cancelReason: 'Autorizado',
      });
    });

    it('cancelar de novo devolve 200 sem trocar motivo nem autor', async () => {
      const { tabId, cokeId } = await launch();
      const first = await cancel(tabId, cokeId, { reason: 'Primeiro' }).expect(
        200,
      );
      const adminToken = await loginAs(app, fx.a.admin.email);

      const second = await cancel(
        tabId,
        cokeId,
        { reason: 'Segundo' },
        adminToken,
      ).expect(200);

      expect(second.body).toEqual(first.body);
      const item = second.body.items.find(
        (i: { id: string }) => i.id === cokeId,
      );
      expect(item.cancelReason).toBe('Primeiro');
      expect(item.canceledBy.id).toBe(fx.a.employee.id);
    });

    it('item já cancelado fora da janela continua 200 para o garçom', async () => {
      const { tabId, cokeId } = await launch();
      await cancel(tabId, cokeId).expect(200);
      await age(cokeId, 10 * 60_000);
      await cancel(tabId, cokeId).expect(200);
    });

    it('reenvio do cancelamento depois de a comanda fechar devolve 200 sem trocar motivo nem autor', async () => {
      const { tabId, cokeId } = await launch();
      await cancel(tabId, cokeId, { reason: 'Primeiro' }).expect(200);
      await closeTab(tabId);
      const adminToken = await loginAs(app, fx.a.admin.email);

      const res = await cancel(
        tabId,
        cokeId,
        { reason: 'Segundo' },
        adminToken,
      ).expect(200);

      expect(res.body.status).toBe('CLOSED');
      const item = res.body.items.find((i: { id: string }) => i.id === cokeId);
      expect(item.cancelReason).toBe('Primeiro');
      expect(item.canceledBy.id).toBe(fx.a.employee.id);
    });

    it('404 ITEM_NOT_FOUND para item de outra comanda ou inexistente', async () => {
      const one = await launch(1);
      const two = await launch(2);

      const other = await cancel(one.tabId, two.cokeId).expect(404);
      expect(other.body.code).toBe('ITEM_NOT_FOUND');
      const missing = await cancel(one.tabId, uuidv7()).expect(404);
      expect(missing.body.code).toBe('ITEM_NOT_FOUND');
      expect(
        await testPrisma.tabItem.count({
          where: { canceledAt: { not: null } },
        }),
      ).toBe(0);
    });

    it('404 TAB_NOT_FOUND para comanda de outro restaurante', async () => {
      const { tabId, cokeId } = await launch();
      const tokenB = await loginAs(app, fx.b.admin.email);
      const res = await cancel(
        tabId,
        cokeId,
        { reason: 'Cliente desistiu' },
        tokenB,
      ).expect(404);
      expect(res.body.code).toBe('TAB_NOT_FOUND');
    });

    it('409 TAB_NOT_OPEN em comanda fechada', async () => {
      const { tabId, cokeId } = await launch();
      await closeTab(tabId);
      const res = await cancel(tabId, cokeId).expect(409);
      expect(res.body.code).toBe('TAB_NOT_OPEN');
    });

    it('400 sem reason, curto, longo ou id inválido', async () => {
      const { tabId, cokeId } = await launch();
      for (const body of [
        {},
        { reason: '' },
        { reason: '  ab  ' },
        { reason: 'x'.repeat(201) },
      ]) {
        await cancel(tabId, cokeId, body).expect(400);
      }
      await cancel(tabId, 'nao-e-uuid').expect(400);
      expect(
        await testPrisma.tabItem.count({
          where: { canceledAt: { not: null } },
        }),
      ).toBe(0);
    });
  });
});
