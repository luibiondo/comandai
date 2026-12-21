import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { lockOpenTab, lockTab } from '../src/tabs/tab-lock.js';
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

describe('Tab history and reopen (e2e)', () => {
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

  const http = () => request(app.getHttpServer());

  const list = (query: Record<string, string>, bearer = adminToken) =>
    http().get('/tabs').query(query).set('Authorization', `Bearer ${bearer}`);

  const reopen = (
    tabId: string,
    body: object = { reason: 'Cliente pediu mais' },
    bearer = adminToken,
  ) =>
    http()
      .post(`/tabs/${tabId}/reopen`)
      .set('Authorization', `Bearer ${bearer}`)
      .send(body);

  const addItems = (tabId: string, items: object[], bearer = token) =>
    http()
      .post(`/tabs/${tabId}/items`)
      .set('Authorization', `Bearer ${bearer}`)
      .send({ items });

  const close = (tabId: string, bearer = token) =>
    http()
      .post(`/tabs/${tabId}/close`)
      .set('Authorization', `Bearer ${bearer}`);

  /** Comanda fechada pela API: 2 × coca (700) com taxa de 10% → 1540. */
  const closedTab = async (number = 1) => {
    const tab = await createTab(fx, { number });
    await addItems(tab.id, [
      { productId: fx.a.products.coke, quantity: 2 },
    ]).expect(201);
    await close(tab.id).expect(200);
    return tab;
  };

  const ids = (res: { body: { items: { id: string }[] } }) =>
    res.body.items.map((tab) => tab.id);

  describe('GET /tabs (histórico por data)', () => {
    const at = (iso: string) => new Date(iso);

    beforeEach(async () => {
      for (const [number, status, closedAt] of [
        [1, 'CLOSED', '2026-12-01T12:00:00.000Z'],
        [2, 'CLOSED', '2026-12-02T00:00:00.000Z'],
        [3, 'CLOSED', '2026-12-02T23:59:59.999Z'],
        [4, 'CLOSED', '2026-12-03T00:00:00.000Z'],
        [5, 'CANCELED', '2026-12-02T10:00:00.000Z'],
        [6, 'CANCELED', '2026-12-05T10:00:00.000Z'],
      ] as const) {
        await createTab(fx, {
          id: uuidv7(),
          number,
          status,
          closedAt: at(closedAt),
          closedById: fx.a.employee.id,
          ...(status === 'CLOSED'
            ? { subtotalCents: 100, serviceFeeCents: 10, totalCents: 110 }
            : { cancelReason: 'teste' }),
        });
      }
    });

    const numbers = (res: { body: { items: { number: number }[] } }) =>
      res.body.items.map((tab) => tab.number).sort((a, b) => a - b);

    it('closedFrom ≤ closedAt < closedTo', async () => {
      const res = await list({
        status: 'CLOSED',
        closedFrom: '2026-12-02T00:00:00.000Z',
        closedTo: '2026-12-03T00:00:00.000Z',
      }).expect(200);
      expect(numbers(res)).toEqual([2, 3]);
    });

    it('cada limite funciona sozinho e vale para CANCELED', async () => {
      const from = await list({
        status: 'CLOSED',
        closedFrom: '2026-12-02T00:00:00.000Z',
      }).expect(200);
      expect(numbers(from)).toEqual([2, 3, 4]);

      const to = await list({
        status: 'CLOSED',
        closedTo: '2026-12-02T00:00:00.000Z',
      }).expect(200);
      expect(numbers(to)).toEqual([1]);

      const canceled = await list({
        status: 'CANCELED',
        closedFrom: '2026-12-02T00:00:00-03:00',
        closedTo: '2026-12-03T00:00:00-03:00',
      }).expect(200);
      expect(numbers(canceled)).toEqual([5]);
    });

    it('o filtro de data mantém a paginação por cursor', async () => {
      const query = {
        status: 'CLOSED',
        closedFrom: '2026-12-01T00:00:00.000Z',
        closedTo: '2026-12-03T00:00:00.000Z',
        limit: '2',
      };
      const page1 = await list(query).expect(200);
      expect(page1.body.items).toHaveLength(2);
      expect(page1.body.nextCursor).toBe(page1.body.items[1].id);
      const page2 = await list({
        ...query,
        cursor: page1.body.nextCursor,
      }).expect(200);
      expect(page2.body.nextCursor).toBeNull();
      expect(
        [...page1.body.items, ...page2.body.items]
          .map((tab: { number: number }) => tab.number)
          .sort((a, b) => a - b),
      ).toEqual([1, 2, 3]);
    });

    it('400 com status OPEN (explícito ou padrão) e para data inválida', async () => {
      const queries: Record<string, string>[] = [
        { status: 'OPEN', closedFrom: '2026-12-02T00:00:00.000Z' },
        { closedTo: '2026-12-02T00:00:00.000Z' },
        { status: 'CLOSED', closedFrom: '2026-12-02' },
        { status: 'CLOSED', closedTo: 'ontem' },
        // Intervalo vazio ou invertido.
        {
          status: 'CLOSED',
          closedFrom: '2026-12-02T00:00:00.000Z',
          closedTo: '2026-12-02T00:00:00.000Z',
        },
        {
          status: 'CANCELED',
          closedFrom: '2026-12-03T00:00:00.000Z',
          closedTo: '2026-12-02T20:00:00-03:00',
        },
      ];
      for (const query of queries) {
        const res = await list(query);
        expect(res.status, JSON.stringify(query)).toBe(400);
      }
    });
  });

  describe('POST /tabs/:id/reopen', () => {
    it('reabre comanda fechada: OPEN, totais ao vivo, registra quem e por quê', async () => {
      const tab = await closedTab();
      const res = await reopen(tab.id, { reason: '  Faltou a sobremesa  ' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: tab.id,
        status: 'OPEN',
        closedAt: null,
        closedBy: null,
        reopenedBy: { id: fx.a.admin.id, name: 'Dona A' },
        reopenReason: 'Faltou a sobremesa',
        totals: { subtotalCents: 1400, serviceFeeCents: 140, totalCents: 1540 },
      });
      expect(new Date(res.body.reopenedAt).toISOString()).toBe(
        res.body.reopenedAt,
      );

      const row = await testPrisma.tab.findUniqueOrThrow({
        where: { id: tab.id },
      });
      expect(row).toMatchObject({
        status: 'OPEN',
        closedAt: null,
        closedById: null,
        subtotalCents: null,
        serviceFeeCents: null,
        totalCents: null,
        reopenedById: fx.a.admin.id,
        reopenReason: 'Faltou a sobremesa',
      });

      // Totais ao vivo: a taxa atual do restaurante vale na hora.
      await testPrisma.restaurant.update({
        where: { id: fx.a.id },
        data: { serviceFeePercent: 15 },
      });
      const live = await http()
        .get(`/tabs/${tab.id}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(live.body.totals).toEqual({
        subtotalCents: 1400,
        serviceFeeCents: 210,
        totalCents: 1610,
      });
    });

    it('depois de reabrir, lançar item e fechar congela o total novo com a taxa atual', async () => {
      const tab = await closedTab();
      await reopen(tab.id).expect(200);
      await testPrisma.restaurant.update({
        where: { id: fx.a.id },
        data: { serviceFeePercent: 12 },
      });

      await addItems(tab.id, [
        { productId: fx.a.products.steak, quantity: 1 },
      ]).expect(201);
      const closed = await close(tab.id).expect(200);

      // 1400 + 5800 = 7200; 12% = 864.
      const totals = {
        subtotalCents: 7200,
        serviceFeeCents: 864,
        totalCents: 8064,
      };
      expect(closed.body).toMatchObject({
        status: 'CLOSED',
        closedBy: { id: fx.a.employee.id },
        reopenedBy: { id: fx.a.admin.id },
        totals,
      });
      expect(
        await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }),
      ).toMatchObject(totals);

      // E a comanda reaberta também pode ser cancelada.
      await reopen(tab.id).expect(200);
      await http()
        .post(`/tabs/${tab.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Desistiu' })
        .expect(200);
    });

    it('já aberta: 200 sem mudar nada', async () => {
      const tab = await closedTab();
      const first = await reopen(tab.id, { reason: 'Primeiro motivo' }).expect(
        200,
      );
      const before = await testPrisma.tab.findUniqueOrThrow({
        where: { id: tab.id },
      });

      const again = await reopen(tab.id, { reason: 'Outro motivo' }).expect(
        200,
      );
      expect(again.body).toEqual(first.body);
      expect(
        await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }),
      ).toEqual(before);

      // Nunca fechada também é só devolvida.
      const neverClosed = await createTab(fx, { number: 7 });
      const res = await reopen(neverClosed.id).expect(200);
      expect(res.body).toMatchObject({
        status: 'OPEN',
        reopenedAt: null,
        reopenedBy: null,
        reopenReason: null,
      });
    });

    it('409 TAB_NOT_CLOSED para comanda cancelada', async () => {
      const tab = await createTab(fx, {
        number: 1,
        status: 'CANCELED',
        closedAt: new Date(),
        closedById: fx.a.admin.id,
        cancelReason: 'teste',
      });
      const res = await reopen(tab.id).expect(409);
      expect(res.body.code).toBe('TAB_NOT_CLOSED');
      expect(
        (await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }))
          .status,
      ).toBe('CANCELED');
    });

    it('409 TAB_NUMBER_IN_USE se outra comanda aberta usa o número', async () => {
      const tab = await closedTab(3);
      await createTab(fx, { number: 3 });

      const res = await reopen(tab.id).expect(409);
      expect(res.body.code).toBe('TAB_NUMBER_IN_USE');
      expect(
        await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }),
      ).toMatchObject({ status: 'CLOSED', totalCents: 1540, reopenedAt: null });
    });

    it('403 para EMPLOYEE; 404 para comanda de B ou inexistente; 401 sem token', async () => {
      const tab = await closedTab();
      await reopen(tab.id, undefined, token).expect(403);
      expect(
        (await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }))
          .status,
      ).toBe('CLOSED');

      const tabB = await createTab(fx, {
        number: 1,
        restaurantId: fx.b.id,
        openedById: fx.b.admin.id,
        status: 'CLOSED',
        closedAt: new Date(),
        subtotalCents: 700,
        serviceFeeCents: 70,
        totalCents: 770,
      });
      for (const id of [tabB.id, uuidv7()]) {
        const res = await reopen(id).expect(404);
        expect(res.body.code).toBe('TAB_NOT_FOUND');
      }
      expect(
        (await testPrisma.tab.findUniqueOrThrow({ where: { id: tabB.id } }))
          .status,
      ).toBe('CLOSED');

      await http().post(`/tabs/${tab.id}/reopen`).send({}).expect(401);
    });

    it('400 para motivo ausente, curto ou longo e id inválido', async () => {
      const tab = await closedTab();
      for (const body of [
        {},
        { reason: '  a ' },
        { reason: 'x'.repeat(201) },
      ]) {
        await reopen(tab.id, body).expect(400);
      }
      await reopen('nao-e-uuid').expect(400);
    });

    it('reaberturas simultâneas: a que espera a trava devolve o estado sem regravar', async () => {
      const tab = await closedTab();
      const holder = await holdTransaction(async (tx) => {
        expect(await lockTab(tx, fx.a.id, tab.id)).toBe('CLOSED');
        await tx.tab.update({
          where: { id: tab.id },
          data: {
            status: 'OPEN',
            closedAt: null,
            closedById: null,
            subtotalCents: null,
            serviceFeeCents: null,
            totalCents: null,
            reopenedAt: new Date(),
            reopenedById: fx.a.admin.id,
            reopenReason: 'Primeira reabertura',
          },
        });
      });

      const response = reopen(tab.id, { reason: 'Segunda' }).then((r) => r);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        status: 'OPEN',
        reopenReason: 'Primeira reabertura',
      });
    });

    it('reabertura esperando a trava enquanto outra comanda abre com o mesmo número: 409', async () => {
      const tab = await closedTab(4);
      // Abertura concorrente ainda sem commit: o índice parcial faz a
      // reabertura esperar e, depois do commit, acusar o número.
      const holder = await holdTransaction((tx) =>
        tx.tab.create({
          data: {
            restaurantId: fx.a.id,
            openedById: fx.a.employee.id,
            number: 4,
          },
        }),
      );

      const response = reopen(tab.id).then((r) => r);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('TAB_NUMBER_IN_USE');
    });

    it('reabertura esperando um fechamento em andamento lê o status já fechado e reabre', async () => {
      // Comanda aberta com itens; outro pedido está fechando (trava + totais, sem commit).
      const tab = await createTab(fx, { number: 1 });
      await addItems(tab.id, [
        { productId: fx.a.products.coke, quantity: 2 },
      ]).expect(201);
      const holder = await holdTransaction(async (tx) => {
        await lockOpenTab(tx, fx.a.id, tab.id);
        await tx.tab.update({
          where: { id: tab.id },
          data: {
            status: 'CLOSED',
            closedAt: new Date(),
            closedById: fx.a.employee.id,
            subtotalCents: 1400,
            serviceFeeCents: 140,
            totalCents: 1540,
          },
        });
      });

      const response = reopen(tab.id).then((r) => r);
      await holder.waitUntilBlocking();
      await holder.commit();
      const res = await response;

      // `FOR UPDATE` relê a versão confirmada: vê CLOSED e reabre (não devolve o OPEN antigo).
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        status: 'OPEN',
        closedAt: null,
        reopenedBy: { id: fx.a.admin.id },
      });
      expect(
        await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }),
      ).toMatchObject({ status: 'OPEN', totalCents: null, closedById: null });
    });

    describe('mesa desativada (D11)', () => {
      const patchTable = (isActive: boolean) =>
        http()
          .patch(`/dining-tables/${fx.a.tables.t1}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ isActive });

      /** Comanda fechada na mesa 1 (2 × coca). */
      const closedTabOnT1 = async () => {
        const tab = await createTab(fx, {
          number: 5,
          diningTableId: fx.a.tables.t1,
        });
        await addItems(tab.id, [
          { productId: fx.a.products.coke, quantity: 2 },
        ]).expect(201);
        await close(tab.id).expect(200);
        return tab;
      };

      it('mesa ativa: a comanda reaberta continua na mesa', async () => {
        const tab = await closedTabOnT1();
        const res = await reopen(tab.id).expect(200);
        expect(res.body.diningTable).toEqual({ id: fx.a.tables.t1, number: 1 });
        // E agora a mesa não desativa (tem comanda aberta).
        const patched = await patchTable(false).expect(409);
        expect(patched.body.code).toBe('DINING_TABLE_HAS_OPEN_TABS');
      });

      it('mesa desativada: reabre sem mesa e a mesa segue inativa', async () => {
        const tab = await closedTabOnT1();
        await patchTable(false).expect(200);

        const res = await reopen(tab.id).expect(200);
        expect(res.body).toMatchObject({ status: 'OPEN', diningTable: null });
        expect(
          await testPrisma.tab.findUniqueOrThrow({ where: { id: tab.id } }),
        ).toMatchObject({ status: 'OPEN', diningTableId: null });
        expect(
          await testPrisma.diningTable.findUniqueOrThrow({
            where: { id: fx.a.tables.t1 },
          }),
        ).toMatchObject({ isActive: false });
        // Desativar de novo continua possível: nenhuma comanda aberta na mesa.
        await patchTable(false).expect(200);
      });

      it('reabertura esperando a desativação da mesa reabre sem mesa', async () => {
        const tab = await closedTabOnT1();
        // Desativação em andamento: mesa travada FOR UPDATE e já inativa, sem commit.
        const holder = await holdTransaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${fx.a.tables.t1}::uuid FOR UPDATE`;
          await tx.diningTable.update({
            where: { id: fx.a.tables.t1 },
            data: { isActive: false },
          });
        });

        const response = reopen(tab.id).then((r) => r);
        await holder.waitUntilBlocking();
        await holder.commit();
        const res = await response;

        expect(res.status).toBe(200);
        expect(res.body).toMatchObject({ status: 'OPEN', diningTable: null });
        expect(
          await testPrisma.tab.count({
            where: { diningTableId: fx.a.tables.t1, status: 'OPEN' },
          }),
        ).toBe(0);
      });

      it('desativação esperando uma reabertura na mesa recebe 409', async () => {
        const tab = await closedTabOnT1();
        // Reabertura em andamento (como `reopen`): comanda e mesa travadas, sem commit.
        const holder = await holdTransaction(async (tx) => {
          await lockTab(tx, fx.a.id, tab.id);
          await tx.$queryRaw`SELECT id FROM dining_tables WHERE id = ${fx.a.tables.t1}::uuid AND is_active FOR SHARE`;
          await tx.tab.update({
            where: { id: tab.id },
            data: {
              status: 'OPEN',
              closedAt: null,
              closedById: null,
              subtotalCents: null,
              serviceFeeCents: null,
              totalCents: null,
            },
          });
        });

        const response = patchTable(false).then((r) => r);
        await holder.waitUntilBlocking();
        await holder.commit();
        const res = await response;

        expect(res.status).toBe(409);
        expect(res.body.code).toBe('DINING_TABLE_HAS_OPEN_TABS');
        expect(
          await testPrisma.diningTable.findUniqueOrThrow({
            where: { id: fx.a.tables.t1 },
          }),
        ).toMatchObject({ isActive: true });
      });
    });

    it('lançamento concorrente com a reabertura não entra na comanda ainda fechada', async () => {
      const tab = await closedTab();
      const holder = await holdTransaction(async (tx) => {
        await lockTab(tx, fx.a.id, tab.id);
      });

      // Antes do commit da reabertura a comanda está fechada: 409 sem gravar.
      const res = await addItems(tab.id, [
        { productId: fx.a.products.coke, quantity: 1 },
      ]);
      await holder.commit();

      expect(res.status).toBe(409);
      expect(res.body.code).toBe('TAB_NOT_OPEN');
      expect(await testPrisma.tabItem.count({ where: { tabId: tab.id } })).toBe(
        1,
      );
    });
  });

  it('o histórico lista a comanda reaberta e fechada de novo uma vez só', async () => {
    const tab = await closedTab();
    await reopen(tab.id).expect(200);
    await close(tab.id).expect(200);
    const res = await list({ status: 'CLOSED' }).expect(200);
    expect(ids(res)).toEqual([tab.id]);
  });
});
