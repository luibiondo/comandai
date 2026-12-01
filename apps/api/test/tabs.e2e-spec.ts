import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DomainError } from '../src/common/domain-error.js';
import type { Prisma } from '../src/generated/prisma/client.js';
import { lockOpenTab } from '../src/tabs/tab-lock.js';
import { createTestApp, loginAs } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';
import { uuidv7 } from './support/ids.js';

const ZERO_TOTALS = { subtotalCents: 0, serviceFeeCents: 0, totalCents: 0 };

/** pid da conexão do Postgres que roda a transação `tx`. */
async function backendPid(tx: Prisma.TransactionClient): Promise<number> {
  const [{ pid }] = await tx.$queryRaw<
    { pid: number }[]
  >`SELECT pg_backend_pid() AS pid`;
  return pid;
}

/** Espera até alguma query ficar bloqueada por uma trava da conexão `pid`. */
async function waitUntilBlockedBy(pid: number): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const [{ blocked }] = await testPrisma.$queryRaw<{ blocked: number }[]>`
      SELECT count(*)::int AS blocked FROM pg_stat_activity
      WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`;
    if (blocked > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Nenhuma query ficou esperando a conexão ${pid}`);
}

type HeldTab = {
  id?: string;
  restaurantId: string;
  openedById: string;
  number: number;
};

/**
 * Grava a comanda numa transação que fica aberta (sem commit) até `commit()`:
 * simula outra requisição gravando ao mesmo tempo que a da API.
 */
async function holdTab(data: HeldTab) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let pid = 0;
  let markInserted = () => {};
  const inserted = new Promise<void>((resolve) => {
    markInserted = resolve;
  });
  const done = testPrisma.$transaction(async (tx) => {
    await tx.tab.create({ data });
    pid = await backendPid(tx);
    markInserted();
    await released;
  });
  await Promise.race([inserted, done]);
  return {
    /** Espera a API ficar bloqueada esperando esta transação. */
    waitUntilBlocking: () => waitUntilBlockedBy(pid),
    commit: async () => {
      release();
      await done;
    },
  };
}

const ascending = (a: number, b: number) => a - b;

describe('Tabs (e2e)', () => {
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

  const open = (body: object, bearer = token) =>
    request(app.getHttpServer())
      .post('/tabs')
      .set('Authorization', `Bearer ${bearer}`)
      .send(body);

  const get = (id: string, bearer = token) =>
    request(app.getHttpServer())
      .get(`/tabs/${id}`)
      .set('Authorization', `Bearer ${bearer}`);

  /**
   * Faz o POST enquanto outras transações gravam (sem commit) as comandas
   * `held`. Cada commit só sai quando o INSERT da API está bloqueado esperando
   * por aquela transação, então a API sempre recebe a violação de unicidade
   * (P2002), depois de já ter passado pela busca pelo id e pela escolha do número.
   */
  const openWhileHolding = async (held: HeldTab[], body: object) => {
    const holders = [];
    for (const data of held) holders.push(await holdTab(data));
    // `.then` dispara a requisição sem esperar a resposta.
    const response = open(body).then((res) => res);
    for (const holder of holders) {
      await holder.waitUntilBlocking();
      await holder.commit();
    }
    return response;
  };

  const createTab = (data: {
    restaurantId?: string;
    openedById?: string;
    number: number;
    id?: string;
    status?: 'OPEN' | 'CLOSED' | 'CANCELED';
    closedById?: string;
    closedAt?: Date;
    cancelReason?: string;
    subtotalCents?: number;
    serviceFeeCents?: number;
    totalCents?: number;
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
    data: {
      productId: string;
      quantity: number;
      unitPriceCents: number;
      createdAt: Date;
      notes?: string;
      canceledAt?: Date;
      canceledById?: string;
      cancelReason?: string;
    },
  ) =>
    testPrisma.tabItem.create({
      data: {
        restaurantId: fx.a.id,
        tabId,
        createdById: fx.a.employee.id,
        ...data,
      },
    });

  const closeTab = (id: string) =>
    testPrisma.tab.update({
      where: { id },
      data: { status: 'CLOSED', closedAt: new Date() },
    });

  describe('POST /tabs', () => {
    it('exige login', async () => {
      await request(app.getHttpServer()).post('/tabs').send({}).expect(401);
    });

    it('abre comanda com número, mesa e cliente', async () => {
      const res = await open({
        number: 12,
        diningTableId: fx.a.tables.t1,
        customerName: '  Ana  ',
      }).expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        number: 12,
        status: 'OPEN',
        diningTable: { id: fx.a.tables.t1, number: 1 },
        customerName: 'Ana',
        openedAt: expect.any(String),
        openedBy: { id: fx.a.employee.id, name: 'Garçom A' },
        closedAt: null,
        activeItemCount: 0,
        totals: ZERO_TOTALS,
        items: [],
        closedBy: null,
        cancelReason: null,
      });
      expect(new Date(res.body.openedAt).toISOString()).toBe(res.body.openedAt);

      const row = await testPrisma.tab.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(row.restaurantId).toBe(fx.a.id);
      expect(row.openedById).toBe(fx.a.employee.id);
    });

    it('abre comanda avulsa (sem mesa nem cliente)', async () => {
      const res = await open({ number: 3 }).expect(201);
      expect(res.body).toMatchObject({
        number: 3,
        diningTable: null,
        customerName: null,
      });
    });

    it('sem número usa o menor livre', async () => {
      const first = await open({ number: 1 }).expect(201);
      await open({ number: 2 }).expect(201);

      const third = await open({}).expect(201);
      expect(third.body.number).toBe(3);

      await closeTab(first.body.id);
      const next = await open({}).expect(201);
      expect(next.body.number).toBe(1);
    });

    it('409 TAB_NUMBER_IN_USE para número em uso; número de comanda fechada pode ser reutilizado', async () => {
      const first = await open({ number: 5 }).expect(201);

      const conflict = await open({ number: 5 }).expect(409);
      expect(conflict.body).toMatchObject({
        statusCode: 409,
        code: 'TAB_NUMBER_IN_USE',
      });

      await closeTab(first.body.id);
      const reused = await open({ number: 5 }).expect(201);
      expect(reused.body.id).not.toBe(first.body.id);
      expect(await testPrisma.tab.count({ where: { number: 5 } })).toBe(2);
    });

    it('número aberto em outro restaurante não conflita', async () => {
      await createTab({
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 5,
      });
      await open({ number: 5 }).expect(201);
    });

    it('404 DINING_TABLE_NOT_FOUND para mesa inativa e para mesa de B', async () => {
      for (const diningTableId of [
        fx.a.tables.inactive9,
        fx.b.tables.t1,
        uuidv7(),
      ]) {
        const res = await open({ number: 4, diningTableId }).expect(404);
        expect(res.body).toMatchObject({
          statusCode: 404,
          code: 'DINING_TABLE_NOT_FOUND',
        });
      }
      expect(await testPrisma.tab.count()).toBe(0);
    });

    it('400 para corpo inválido', async () => {
      for (const body of [
        { number: 0 },
        { number: 10000 },
        { number: 1.5 },
        { customerName: '   ' },
        { customerName: 'x'.repeat(81) },
        { id: 'nao-e-uuid' },
        { diningTableId: 'nao-e-uuid' },
      ]) {
        const res = await open(body).expect(400);
        expect(res.body.code).toBeUndefined();
      }
      expect(await testPrisma.tab.count()).toBe(0);
    });

    it('400 para id que não é UUID v7', async () => {
      const res = await open({ id: randomUUID(), number: 1 }).expect(400);
      expect(res.body.code).toBeUndefined();
      expect(await testPrisma.tab.count()).toBe(0);
    });

    it('retry com o mesmo id não duplica', async () => {
      const id = uuidv7();
      const body = {
        id,
        number: 7,
        diningTableId: fx.a.tables.t2,
        customerName: 'Bia',
      };
      const first = await open(body).expect(201);
      const second = await open(body).expect(201);

      expect(first.body.id).toBe(id);
      expect(second.body).toEqual(first.body);
      expect(await testPrisma.tab.count()).toBe(1);

      // O reenvio devolve a comanda existente sem alterar nada.
      const changed = await open({ id, number: 8, customerName: 'Outra' });
      expect(changed.status).toBe(201);
      expect(changed.body).toEqual(first.body);
      expect(await testPrisma.tab.count()).toBe(1);
    });

    it('retry simultâneo com o mesmo id não duplica', async () => {
      const id = uuidv7();
      const results = await Promise.all([open({ id }), open({ id })]);

      expect(results.map((r) => r.status)).toEqual([201, 201]);
      expect(results.map((r) => r.body.id)).toEqual([id, id]);
      expect(await testPrisma.tab.count()).toBe(1);
    });

    it('retry concorrente: o mesmo id gravado durante a abertura devolve a comanda', async () => {
      const id = uuidv7();
      const res = await openWhileHolding(
        [
          {
            id,
            restaurantId: fx.a.id,
            openedById: fx.a.employee.id,
            number: 1,
          },
        ],
        { id, customerName: 'Caio' },
      );

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ id, number: 1, customerName: null });
      expect(await testPrisma.tab.count()).toBe(1);
    });

    it('409 ID_CONFLICT para id gravado em outro restaurante durante a abertura', async () => {
      const id = uuidv7();
      const res = await openWhileHolding(
        [{ id, restaurantId: fx.b.id, openedById: fx.b.admin.id, number: 1 }],
        { id },
      );

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ statusCode: 409, code: 'ID_CONFLICT' });
      expect(
        await testPrisma.tab.count({ where: { restaurantId: fx.a.id } }),
      ).toBe(0);
    });

    it('409 ID_CONFLICT para id de comanda de outro restaurante', async () => {
      const tabB = await createTab({
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        number: 1,
      });

      const res = await open({ id: tabB.id, number: 1 }).expect(409);
      expect(res.body).toMatchObject({ statusCode: 409, code: 'ID_CONFLICT' });

      const after = await testPrisma.tab.findUniqueOrThrow({
        where: { id: tabB.id },
      });
      expect(after).toEqual(tabB);
      expect(await testPrisma.tab.count()).toBe(1);
    });

    it('duas aberturas simultâneas com o mesmo número', async () => {
      const results = await Promise.all([
        open({ number: 20 }),
        open({ number: 20 }),
      ]);

      expect(results.map((r) => r.status).sort(ascending)).toEqual([201, 409]);
      const conflict = results.find((r) => r.status === 409)!;
      expect(conflict.body.code).toBe('TAB_NUMBER_IN_USE');
      expect(await testPrisma.tab.count({ where: { number: 20 } })).toBe(1);
    });

    it('aberturas simultâneas sem número recebem números diferentes', async () => {
      const results = await Promise.all([open({}), open({}), open({})]);

      expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
      expect(
        results.map((r) => r.body.number as number).sort(ascending),
      ).toEqual([1, 2, 3]);
    });

    it('sem número, se outra abertura grava o mesmo número, tenta de novo', async () => {
      const res = await openWhileHolding(
        [{ restaurantId: fx.a.id, openedById: fx.a.employee.id, number: 1 }],
        {},
      );

      expect(res.status).toBe(201);
      expect(res.body.number).toBe(2);
      expect(await testPrisma.tab.count({ where: { status: 'OPEN' } })).toBe(2);
    });

    it('sem número, tenta de novo até 3 vezes', async () => {
      // Cada tentativa perde a corrida para uma comanda: 1, 2 e 3. A quarta pega o 4.
      const res = await openWhileHolding(
        [1, 2, 3].map((number) => ({
          restaurantId: fx.a.id,
          openedById: fx.a.employee.id,
          number,
        })),
        {},
      );

      expect(res.status).toBe(201);
      expect(res.body.number).toBe(4);
    });
  });

  describe('GET /tabs/:id', () => {
    it('devolve o detalhe com itens, cancelados inclusive, e totais da pré-conta', async () => {
      await testPrisma.restaurant.update({
        where: { id: fx.a.id },
        data: { serviceFeePercent: 12 },
      });
      const opened = await open({
        number: 9,
        diningTableId: fx.a.tables.t3,
      }).expect(201);
      const tabId: string = opened.body.id;

      const t0 = new Date('2026-12-01T12:00:00.000Z');
      const t1 = new Date('2026-12-01T12:01:00.000Z');
      const canceledAt = new Date('2026-12-01T12:02:00.000Z');
      const coke = await addItem(tabId, {
        productId: fx.a.products.coke,
        quantity: 2,
        unitPriceCents: 700,
        createdAt: t0,
        notes: 'sem gelo',
      });
      const steak = await addItem(tabId, {
        productId: fx.a.products.steak,
        quantity: 1,
        unitPriceCents: 5800,
        createdAt: t1,
        canceledAt,
        canceledById: fx.a.admin.id,
        cancelReason: 'pedido errado',
      });

      const res = await get(tabId).expect(200);
      expect(res.body).toEqual({
        ...opened.body,
        activeItemCount: 1,
        // 1400 × 12% = 168; o filé cancelado não entra.
        totals: { subtotalCents: 1400, serviceFeeCents: 168, totalCents: 1568 },
        items: [
          {
            id: coke.id,
            productId: fx.a.products.coke,
            productName: 'Coca',
            quantity: 2,
            unitPriceCents: 700,
            totalCents: 1400,
            notes: 'sem gelo',
            createdAt: t0.toISOString(),
            createdBy: { id: fx.a.employee.id, name: 'Garçom A' },
            canceledAt: null,
            canceledBy: null,
            cancelReason: null,
          },
          {
            id: steak.id,
            productId: fx.a.products.steak,
            productName: 'Filé',
            quantity: 1,
            unitPriceCents: 5800,
            totalCents: 5800,
            notes: null,
            createdAt: t1.toISOString(),
            createdBy: { id: fx.a.employee.id, name: 'Garçom A' },
            canceledAt: canceledAt.toISOString(),
            canceledBy: { id: fx.a.admin.id, name: 'Dona A' },
            cancelReason: 'pedido errado',
          },
        ],
      });
    });

    it('comanda fechada usa os totais congelados', async () => {
      const closedAt = new Date('2026-12-01T13:00:00.000Z');
      const tab = await createTab({
        number: 1,
        status: 'CLOSED',
        closedAt,
        closedById: fx.a.admin.id,
        subtotalCents: 1400,
        serviceFeeCents: 0,
        totalCents: 1400,
      });
      await addItem(tab.id, {
        productId: fx.a.products.coke,
        quantity: 3,
        unitPriceCents: 700,
        createdAt: new Date('2026-12-01T12:00:00.000Z'),
      });

      const res = await get(tab.id).expect(200);
      expect(res.body).toMatchObject({
        status: 'CLOSED',
        closedAt: closedAt.toISOString(),
        closedBy: { id: fx.a.admin.id, name: 'Dona A' },
        activeItemCount: 1,
        totals: { subtotalCents: 1400, serviceFeeCents: 0, totalCents: 1400 },
      });
    });

    it('comanda cancelada tem totais zerados', async () => {
      const tab = await createTab({
        number: 1,
        status: 'CANCELED',
        closedAt: new Date(),
        closedById: fx.a.admin.id,
        cancelReason: 'cliente desistiu',
      });
      await addItem(tab.id, {
        productId: fx.a.products.coke,
        quantity: 1,
        unitPriceCents: 700,
        createdAt: new Date(),
      });

      const res = await get(tab.id).expect(200);
      expect(res.body).toMatchObject({
        status: 'CANCELED',
        cancelReason: 'cliente desistiu',
        totals: ZERO_TOTALS,
      });
    });

    it('404 TAB_NOT_FOUND para comanda de outro restaurante ou inexistente', async () => {
      const opened = await open({ number: 1 }).expect(201);
      const tokenB = await loginAs(app, fx.b.admin.email);

      for (const [id, bearer] of [
        [opened.body.id, tokenB],
        [uuidv7(), token],
      ] as const) {
        const res = await get(id, bearer).expect(404);
        expect(res.body).toMatchObject({
          statusCode: 404,
          code: 'TAB_NOT_FOUND',
        });
      }
    });

    it('400 para id inválido', async () => {
      await get('nao-e-uuid').expect(400);
    });
  });

  describe('GET /tabs', () => {
    const list = (query: string, bearer = token) =>
      request(app.getHttpServer())
        .get(`/tabs${query}`)
        .set('Authorization', `Bearer ${bearer}`);

    const createTab = (data: {
      restaurantId?: string;
      number: number;
      status?: 'OPEN' | 'CLOSED' | 'CANCELED';
      diningTableId?: string;
    }) => {
      const closed = data.status === 'CLOSED';
      return testPrisma.tab.create({
        data: {
          id: uuidv7(),
          restaurantId: data.restaurantId ?? fx.a.id,
          number: data.number,
          status: data.status ?? 'OPEN',
          diningTableId: data.diningTableId,
          openedById: fx.a.employee.id,
          ...(closed && {
            closedAt: new Date('2026-12-01T13:00:00.000Z'),
            closedById: fx.a.admin.id,
            subtotalCents: 1000,
            serviceFeeCents: 100,
            totalCents: 1100,
          }),
        },
      });
    };

    it('padrão lista abertas por número, sem cursor', async () => {
      await createTab({ number: 7 });
      await createTab({ number: 1 });
      await createTab({ number: 3 });
      await createTab({ number: 2, status: 'CLOSED' });

      const res = await list('').expect(200);

      expect(res.body.items.map((t: { number: number }) => t.number)).toEqual([
        1, 3, 7,
      ]);
      expect(res.body.nextCursor).toBeNull();
    });

    it('filtra por diningTableId e por number', async () => {
      await createTab({ number: 1, diningTableId: fx.a.tables.t1 });
      await createTab({ number: 2, diningTableId: fx.a.tables.t2 });
      await createTab({ number: 3, diningTableId: fx.a.tables.t2 });

      const byTable = await list(`?diningTableId=${fx.a.tables.t2}`).expect(
        200,
      );
      expect(
        byTable.body.items.map((t: { number: number }) => t.number),
      ).toEqual([2, 3]);

      const byNumber = await list('?number=3').expect(200);
      expect(byNumber.body.items).toHaveLength(1);
      expect(byNumber.body.items[0].number).toBe(3);

      const both = await list(
        `?number=1&diningTableId=${fx.a.tables.t2}`,
      ).expect(200);
      expect(both.body.items).toEqual([]);

      const otherRestaurantTable = await list(
        `?diningTableId=${fx.b.tables.t1}`,
      ).expect(200);
      expect(otherRestaurantTable.body).toEqual({
        items: [],
        nextCursor: null,
      });
    });

    it('histórico CLOSED pagina por cursor', async () => {
      const ids: string[] = [];
      for (const number of [1, 2, 3]) {
        ids.push((await createTab({ number, status: 'CLOSED' })).id);
      }
      await createTab({ number: 4, status: 'CANCELED' });
      await createTab({ number: 5 });
      const newestFirst = [...ids].sort().reverse();

      const page1 = await list('?status=CLOSED&limit=2').expect(200);
      expect(page1.body.items.map((t: { id: string }) => t.id)).toEqual(
        newestFirst.slice(0, 2),
      );
      expect(page1.body.nextCursor).toBe(newestFirst[1]);
      expect(page1.body.items[0].totals).toEqual({
        subtotalCents: 1000,
        serviceFeeCents: 100,
        totalCents: 1100,
      });

      const page2 = await list(
        `?status=CLOSED&limit=2&cursor=${page1.body.nextCursor}`,
      ).expect(200);
      expect(page2.body.items.map((t: { id: string }) => t.id)).toEqual([
        newestFirst[2],
      ]);
      expect(page2.body.nextCursor).toBeNull();
    });

    it('histórico CANCELED traz só canceladas, com totais zerados', async () => {
      await createTab({ number: 1, status: 'CLOSED' });
      const canceled = await createTab({ number: 2, status: 'CANCELED' });

      const res = await list('?status=CANCELED').expect(200);

      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].id).toBe(canceled.id);
      expect(res.body.items[0].totals).toEqual(ZERO_TOTALS);
    });

    it('não lista comandas de B', async () => {
      await createTab({ restaurantId: fx.b.id, number: 1 });
      await createTab({ restaurantId: fx.b.id, number: 2, status: 'CLOSED' });

      const open = await list('').expect(200);
      expect(open.body.items).toEqual([]);
      const closed = await list('?status=CLOSED').expect(200);
      expect(closed.body.items).toEqual([]);
    });

    it('400 para limit fora de 1..100, cursor e status inválidos; 401 sem token', async () => {
      await list('?limit=0').expect(400);
      await list('?limit=101').expect(400);
      await list('?status=INVALID').expect(400);
      await list('?cursor=nao-e-uuid').expect(400);
      await request(app.getHttpServer()).get('/tabs').expect(401);
    });
  });

  describe('PATCH /tabs/:id', () => {
    const patch = (id: string, body: object, bearer = token) =>
      request(app.getHttpServer())
        .patch(`/tabs/${id}`)
        .set('Authorization', `Bearer ${bearer}`)
        .send(body);

    it('transfere de mesa e muda o nome do cliente', async () => {
      const opened = await open({
        number: 3,
        diningTableId: fx.a.tables.t1,
      }).expect(201);

      const res = await patch(opened.body.id, {
        diningTableId: fx.a.tables.t2,
        customerName: '  Maria  ',
        number: 12,
      }).expect(200);

      expect(res.body).toMatchObject({
        id: opened.body.id,
        number: 12,
        status: 'OPEN',
        diningTable: { id: fx.a.tables.t2, number: 2 },
        customerName: 'Maria',
      });
      expect(await get(opened.body.id).expect(200)).toHaveProperty(
        'body.number',
        12,
      );
    });

    it('diningTableId null tira da mesa e customerName null limpa o nome', async () => {
      const opened = await open({
        number: 3,
        diningTableId: fx.a.tables.t1,
        customerName: 'João',
      }).expect(201);

      const res = await patch(opened.body.id, {
        diningTableId: null,
        customerName: null,
      }).expect(200);

      expect(res.body.diningTable).toBeNull();
      expect(res.body.customerName).toBeNull();
      expect(res.body.number).toBe(3);
    });

    it('409 TAB_NUMBER_IN_USE ao trocar para o número de outra comanda aberta', async () => {
      await open({ number: 1 }).expect(201);
      const second = await open({ number: 2 }).expect(201);

      const res = await patch(second.body.id, { number: 1 }).expect(409);
      expect(res.body.code).toBe('TAB_NUMBER_IN_USE');
      // Manter o próprio número não é conflito.
      await patch(second.body.id, { number: 2 }).expect(200);
    });

    it('409 TAB_NOT_OPEN em comanda fechada', async () => {
      const opened = await open({ number: 1 }).expect(201);
      await closeTab(opened.body.id);

      const res = await patch(opened.body.id, { customerName: 'X' }).expect(
        409,
      );
      expect(res.body.code).toBe('TAB_NOT_OPEN');
    });

    it('404 para mesa inexistente, inativa ou de outro restaurante', async () => {
      const opened = await open({ number: 1 }).expect(201);
      for (const diningTableId of [
        fx.b.tables.t1,
        fx.a.tables.inactive9,
        uuidv7(),
      ]) {
        const res = await patch(opened.body.id, { diningTableId }).expect(404);
        expect(res.body.code).toBe('DINING_TABLE_NOT_FOUND');
      }
    });

    it('404 TAB_NOT_FOUND para comanda de outro restaurante ou inexistente', async () => {
      const opened = await open({ number: 1 }).expect(201);
      const tokenB = await loginAs(app, fx.b.admin.email);

      const res = await patch(
        opened.body.id,
        { customerName: 'X' },
        tokenB,
      ).expect(404);
      expect(res.body.code).toBe('TAB_NOT_FOUND');
      await patch(uuidv7(), { customerName: 'X' }).expect(404);
      expect(
        (
          await testPrisma.tab.findUniqueOrThrow({
            where: { id: opened.body.id },
          })
        ).customerName,
      ).toBeNull();
    });

    it('400 com corpo vazio, campos inválidos e id inválido; 401 sem token', async () => {
      const opened = await open({ number: 1 }).expect(201);
      await patch(opened.body.id, {}).expect(400);
      await patch(opened.body.id, { number: 0 }).expect(400);
      await patch(opened.body.id, { customerName: '   ' }).expect(400);
      await patch(opened.body.id, { diningTableId: 'nao-e-uuid' }).expect(400);
      await patch('nao-e-uuid', { number: 2 }).expect(400);
      await request(app.getHttpServer())
        .patch(`/tabs/${opened.body.id}`)
        .send({ number: 2 })
        .expect(401);
    });
  });

  describe('lockOpenTab', () => {
    const lock = (restaurantId: string, tabId: string) =>
      testPrisma.$transaction((tx) => lockOpenTab(tx, restaurantId, tabId));

    const errorOf = (promise: Promise<unknown>) =>
      promise.then(
        () => undefined,
        (error: unknown) => error,
      );

    const expectDomainError = (
      error: unknown,
      status: number,
      code: string,
    ) => {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).getStatus()).toBe(status);
      expect((error as DomainError).getResponse()).toMatchObject({ code });
    };

    it('passa em comanda aberta do restaurante', async () => {
      const tab = await createTab({ number: 1 });
      await expect(lock(fx.a.id, tab.id)).resolves.toBeUndefined();
    });

    it('TAB_NOT_OPEN para comanda fechada ou cancelada', async () => {
      const closed = await createTab({ number: 1, status: 'CLOSED' });
      const canceled = await createTab({ number: 2, status: 'CANCELED' });
      expectDomainError(
        await errorOf(lock(fx.a.id, closed.id)),
        409,
        'TAB_NOT_OPEN',
      );
      expectDomainError(
        await errorOf(lock(fx.a.id, canceled.id)),
        409,
        'TAB_NOT_OPEN',
      );
    });

    it('TAB_NOT_FOUND para comanda de outro restaurante ou inexistente', async () => {
      const tab = await createTab({ number: 1 });
      expectDomainError(
        await errorOf(lock(fx.b.id, tab.id)),
        404,
        'TAB_NOT_FOUND',
      );
      expectDomainError(
        await errorOf(lock(fx.a.id, uuidv7())),
        404,
        'TAB_NOT_FOUND',
      );
    });

    it('segura a comanda até o fim da transação', async () => {
      const tab = await createTab({ number: 1 });
      let secondSettled = false;
      let second: Promise<unknown> = Promise.resolve();

      await testPrisma.$transaction(async (tx) => {
        await lockOpenTab(tx, fx.a.id, tab.id);
        const pid = await backendPid(tx);
        second = errorOf(lock(fx.a.id, tab.id)).finally(() => {
          secondSettled = true;
        });
        // A segunda trava espera a primeira transação terminar.
        await waitUntilBlockedBy(pid);
        expect(secondSettled).toBe(false);
        await tx.tab.update({
          where: { id: tab.id },
          data: { status: 'CLOSED', closedAt: new Date() },
        });
      });

      // Depois do commit, a segunda vê a comanda já fechada.
      expectDomainError(await second, 409, 'TAB_NOT_OPEN');
    });
  });
});
