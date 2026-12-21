import { request as httpRequest, type ClientRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { SSE_HEARTBEAT_MS } from '../src/events/tab-events.js';
import { createTestApp, loginAs } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';
import { uuidv7 } from './support/ids.js';

/** Tempo máximo esperando um evento (o servidor emite logo depois do commit). */
const WAIT_MS = 3_000;

interface ReceivedEvent {
  event: string;
  data: { type: string; tabId: string; at: string };
}

/** Cliente SSE mínimo: lê o stream do servidor real e separa os eventos. */
interface SseClient {
  status: number;
  contentType: string | undefined;
  events: ReceivedEvent[];
  /** Espera até haver `count` eventos (ou estoura em `WAIT_MS`). */
  waitFor: (count: number) => Promise<ReceivedEvent[]>;
}

function parseEvents(raw: string): ReceivedEvent[] {
  const events: ReceivedEvent[] = [];
  for (const block of raw.split('\n\n')) {
    const lines = block.split('\n');
    const event = lines.find((l) => l.startsWith('event: '))?.slice(7);
    const data = lines.find((l) => l.startsWith('data: '))?.slice(6);
    if (event && data) {
      events.push({ event, data: JSON.parse(data) as ReceivedEvent['data'] });
    }
  }
  return events;
}

describe('Tempo real: GET /events (e2e)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let fx: Fixture;
  let token: string;
  let adminToken: string;
  let adminBToken: string;
  const clients: ClientRequest[] = [];

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0, '127.0.0.1');
    const { port } = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    await resetDb();
    fx = await seedFixture();
    token = await loginAs(app, fx.a.employee.email);
    adminToken = await loginAs(app, fx.a.admin.email);
    adminBToken = await loginAs(app, fx.b.admin.email);
  });

  afterEach(() => {
    for (const client of clients.splice(0)) client.destroy();
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  /** Abre o stream e resolve quando chegam os headers (já inscrito no servidor). */
  const listen = (bearer?: string): Promise<SseClient> =>
    new Promise((resolve, reject) => {
      const req = httpRequest(`${baseUrl}/events`, {
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
      });
      clients.push(req);
      const timer = setTimeout(
        () => reject(new Error('sem resposta de /events')),
        WAIT_MS,
      );
      req.on('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      req.on('response', (res) => {
        clearTimeout(timer);
        let raw = '';
        const waiters = new Set<() => void>();
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          raw += chunk;
          client.events = parseEvents(raw);
          for (const waiter of waiters) waiter();
        });
        // Reset do socket ao fechar o cliente: esperado.
        res.on('error', () => undefined);
        const waitUntil = <T>(ready: () => T | undefined, what: string) =>
          new Promise<T>((done, fail) => {
            const check = () => {
              const value = ready();
              if (value === undefined) return;
              waiters.delete(check);
              clearTimeout(deadline);
              done(value);
            };
            const deadline = setTimeout(() => {
              waiters.delete(check);
              fail(new Error(`${what} não chegou; recebido: ${raw}`));
            }, WAIT_MS);
            waiters.add(check);
            check();
          });
        const client: SseClient = {
          status: res.statusCode ?? 0,
          contentType: res.headers['content-type'],
          events: [],
          waitFor: (count) =>
            waitUntil(
              () =>
                client.events.length >= count
                  ? client.events.slice(0, count)
                  : undefined,
              `${count} evento(s)`,
            ),
        };
        resolve(client);
      });
      req.end();
    });

  const http = () => request(app.getHttpServer());
  const auth = (bearer: string) => `Bearer ${bearer}`;

  const openTab = (body: object = {}, bearer = token) =>
    http().post('/tabs').set('Authorization', auth(bearer)).send(body);

  const addItems = (tabId: string, items: object[], bearer = token) =>
    http()
      .post(`/tabs/${tabId}/items`)
      .set('Authorization', auth(bearer))
      .send({ items });

  const cancelItem = (tabId: string, itemId: string, bearer = token) =>
    http()
      .post(`/tabs/${tabId}/items/${itemId}/cancel`)
      .set('Authorization', auth(bearer))
      .send({ reason: 'Errou o pedido' });

  const close = (tabId: string, bearer = token) =>
    http().post(`/tabs/${tabId}/close`).set('Authorization', auth(bearer));

  const reopen = (tabId: string, bearer = adminToken) =>
    http()
      .post(`/tabs/${tabId}/reopen`)
      .set('Authorization', auth(bearer))
      .send({ reason: 'Cliente pediu mais' });

  const cancelTab = (tabId: string, bearer = adminToken) =>
    http()
      .post(`/tabs/${tabId}/cancel`)
      .set('Authorization', auth(bearer))
      .send({ reason: 'Cliente foi embora' });

  const patchTab = (tabId: string, body: object, bearer = token) =>
    http()
      .patch(`/tabs/${tabId}`)
      .set('Authorization', auth(bearer))
      .send(body);

  const summary = (events: ReceivedEvent[]) =>
    events.map((e) => [e.event, e.data.type, e.data.tabId]);

  it('cada escrita na comanda gera o evento, na ordem, com o tabId', async () => {
    const sse = await listen(adminToken);
    expect(sse.status).toBe(200);
    expect(sse.contentType).toMatch(/^text\/event-stream/);

    const tabId = uuidv7();
    const item1 = uuidv7();
    const before = Date.now();
    await openTab({ id: tabId, number: 7 }).expect(201);
    await patchTab(tabId, { customerName: 'Ana' }).expect(200);
    await addItems(tabId, [
      { id: item1, productId: fx.a.products.coke, quantity: 1 },
    ]).expect(201);
    await cancelItem(tabId, item1).expect(200);
    await addItems(tabId, [
      { productId: fx.a.products.steak, quantity: 1 },
    ]).expect(201);
    await close(tabId).expect(200);
    await reopen(tabId).expect(200);
    await cancelTab(tabId).expect(200);

    const types = [
      'tab.opened',
      'tab.updated',
      'tab.items_added',
      'tab.item_canceled',
      'tab.items_added',
      'tab.closed',
      'tab.reopened',
      'tab.canceled',
    ];
    const events = await sse.waitFor(types.length);
    expect(summary(events)).toEqual(types.map((t) => [t, t, tabId]));
    for (const { data } of events) {
      expect(Object.keys(data).sort()).toEqual(['at', 'tabId', 'type']);
      expect(new Date(data.at).toISOString()).toBe(data.at);
      expect(Date.parse(data.at)).toBeGreaterThanOrEqual(before - 1_000);
    }
  });

  it('o garçom também ouve; ouvinte de B não recebe nada de A', async () => {
    const sseA = await listen(token);
    const sseB = await listen(adminBToken);

    const tabA = (await openTab({ number: 3 }).expect(201)).body as {
      id: string;
    };
    await addItems(tabA.id, [
      { productId: fx.a.products.coke, quantity: 2 },
    ]).expect(201);
    // Marcador em B: se algo de A tivesse vazado, chegaria antes dele.
    const tabB = (await openTab({ number: 3 }, adminBToken).expect(201))
      .body as { id: string };

    expect(summary(await sseA.waitFor(2))).toEqual([
      ['tab.opened', 'tab.opened', tabA.id],
      ['tab.items_added', 'tab.items_added', tabA.id],
    ]);
    expect(summary(await sseB.waitFor(1))).toEqual([
      ['tab.opened', 'tab.opened', tabB.id],
    ]);
    expect(sseA.events.map((e) => e.data.tabId)).not.toContain(tabB.id);
  });

  it('operação que falha e reenvio idempotente não geram evento', async () => {
    const sse = await listen(adminToken);

    const tabId = uuidv7();
    const itemId = uuidv7();
    await openTab({ id: tabId, number: 1 }).expect(201);
    await openTab({ id: tabId, number: 1 }).expect(201); // reenvio
    const item = { id: itemId, productId: fx.a.products.coke, quantity: 1 };
    await addItems(tabId, [item]).expect(201);
    await addItems(tabId, [item]).expect(201); // reenvio
    const unavailable = await addItems(tabId, [
      { productId: fx.a.products.retired, quantity: 1 },
    ]).expect(422);
    expect(unavailable.body.code).toBe('PRODUCT_UNAVAILABLE');
    await openTab({ number: 1 }).expect(409); // número em uso
    await close(tabId).expect(200);
    await close(tabId).expect(200); // reenvio
    const notOpen = await addItems(tabId, [
      { productId: fx.a.products.coke, quantity: 1 },
    ]).expect(409);
    expect(notOpen.body.code).toBe('TAB_NOT_OPEN');

    const otherId = uuidv7();
    await openTab({ id: otherId, number: 2 }).expect(201);
    await reopen(otherId).expect(200); // já aberta: não muda nada
    await cancelItem(tabId, itemId).expect(409); // comanda fechada
    // Marcador: qualquer evento indevido teria chegado antes dele.
    await patchTab(otherId, { customerName: 'Marcador' }).expect(200);
    await patchTab(otherId, { customerName: 'Marcador' }).expect(200); // sem mudança
    await patchTab(otherId, { number: 2 }).expect(200); // sem mudança
    // Mesa: null→null e a mesma mesa de novo também não mudam nada.
    const noTable = await patchTab(otherId, { diningTableId: null }).expect(
      200,
    );
    const sameTable = uuidv7();
    await openTab({
      id: sameTable,
      number: 8,
      diningTableId: fx.a.tables.t1,
    }).expect(201);
    const repeated = await patchTab(sameTable, {
      diningTableId: fx.a.tables.t1,
    }).expect(200);
    const current = await http()
      .get(`/tabs/${sameTable}`)
      .set('Authorization', auth(token))
      .expect(200);
    // Sem mudança, a resposta é a comanda atual.
    expect(repeated.body).toEqual(current.body);
    expect(noTable.body.diningTable).toBeNull();
    // Segundo marcador: o PATCH repetido acima não pode ter emitido nada.
    const lastId = uuidv7();
    await openTab({ id: lastId, number: 3 }).expect(201);

    const expected = [
      ['tab.opened', 'tab.opened', tabId],
      ['tab.items_added', 'tab.items_added', tabId],
      ['tab.closed', 'tab.closed', tabId],
      ['tab.opened', 'tab.opened', otherId],
      ['tab.updated', 'tab.updated', otherId],
      ['tab.opened', 'tab.opened', sameTable],
      ['tab.opened', 'tab.opened', lastId],
    ];
    expect(summary(await sse.waitFor(expected.length))).toEqual(expected);
  });

  it('item já cancelado e comanda já cancelada não geram evento de novo', async () => {
    const sse = await listen(adminToken);

    const tabId = uuidv7();
    const itemId = uuidv7();
    await openTab({ id: tabId, number: 4 }).expect(201);
    await addItems(tabId, [
      { id: itemId, productId: fx.a.products.coke, quantity: 1 },
    ]).expect(201);
    await cancelItem(tabId, itemId).expect(200);
    await cancelItem(tabId, itemId).expect(200); // reenvio
    await cancelTab(tabId).expect(200);
    await cancelTab(tabId).expect(200); // reenvio
    await reopen(tabId).expect(409); // cancelada não reabre
    const marker = (await openTab({ number: 5 }).expect(201)).body as {
      id: string;
    };

    const expected = [
      ['tab.opened', 'tab.opened', tabId],
      ['tab.items_added', 'tab.items_added', tabId],
      ['tab.item_canceled', 'tab.item_canceled', tabId],
      ['tab.canceled', 'tab.canceled', tabId],
      ['tab.opened', 'tab.opened', marker.id],
    ];
    expect(summary(await sse.waitFor(expected.length))).toEqual(expected);
  });

  it('sem token → 401', async () => {
    await http().get('/events').expect(401);
    const sse = await listen();
    expect(sse.status).toBe(401);
  });
});

describe('Tempo real: expiração do token (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0, '127.0.0.1');
    await resetDb();
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  it('o stream termina quando o access token expira', async () => {
    const fx = await seedFixture();
    const user = await testPrisma.user.findUniqueOrThrow({
      where: { email: fx.a.employee.email },
    });
    const bearer = await app
      .get(JwtService)
      .signAsync({ sub: user.id, ver: user.sessionVersion }, { expiresIn: 1 });
    const { port } = app.getHttpServer().address() as AddressInfo;
    const req = httpRequest(`http://127.0.0.1:${port}/events`, {
      headers: { Authorization: `Bearer ${bearer}` },
    });
    req.on('error', () => undefined);
    try {
      const startedAt = Date.now();
      const result = await new Promise<{ status?: number; endedAt: number }>(
        (resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error('o stream não terminou após o exp')),
            WAIT_MS,
          );
          req.on('response', (res) => {
            res.resume();
            res.on('error', () => undefined);
            res.on('end', () => {
              clearTimeout(timer);
              resolve({ status: res.statusCode, endedAt: Date.now() });
            });
          });
          req.end();
        },
      );
      expect(result.status).toBe(200);
      expect(result.endedAt - startedAt).toBeLessThan(2_500);
    } finally {
      req.destroy();
    }
  });
});

describe('Tempo real: heartbeat (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp({
      configure: (builder) =>
        builder.overrideProvider(SSE_HEARTBEAT_MS).useValue(20),
    });
    await app.listen(0, '127.0.0.1');
    await resetDb();
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  it('envia um comentário de heartbeat periódico', async () => {
    const fx = await seedFixture();
    const bearer = await loginAs(app, fx.a.employee.email);
    const { port } = app.getHttpServer().address() as AddressInfo;
    const req = httpRequest(`http://127.0.0.1:${port}/events`, {
      headers: { Authorization: `Bearer ${bearer}` },
    });
    try {
      const raw = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('sem heartbeat')),
          WAIT_MS,
        );
        req.on('error', reject);
        req.on('response', (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('error', () => undefined);
          res.on('data', (chunk: string) => {
            body += chunk;
            // Dois heartbeats: prova que é periódico, não só o primeiro.
            if ((body.match(/^: /gm) ?? []).length >= 2) {
              clearTimeout(timer);
              resolve(body);
            }
          });
        });
        req.end();
      });
      expect(raw).toMatch(/^: heartbeat$/m);
      expect(raw).not.toMatch(/^data: /m);
    } finally {
      req.destroy();
    }
  });
});

describe('Tempo real: desligamento (e2e)', () => {
  it('app.close() termina logo mesmo com um /events aberto', async () => {
    await resetDb();
    const app = await createTestApp();
    await app.listen(0, '127.0.0.1');
    const fx = await seedFixture();
    const bearer = await loginAs(app, fx.a.employee.email);
    const { port } = app.getHttpServer().address() as AddressInfo;
    const req = httpRequest(`http://127.0.0.1:${port}/events`, {
      headers: { Authorization: `Bearer ${bearer}` },
    });
    req.on('error', () => undefined);
    try {
      // `closed` resolve quando o servidor derruba a conexão do stream (vai
      // dentro de um objeto para o `resolve` não esperar por ela).
      const { closed: streamClosed } = await new Promise<{
        closed: Promise<void>;
      }>((resolve, reject) => {
        req.on('response', (res) => {
          res.on('error', () => undefined);
          resolve({ closed: new Promise((done) => res.on('close', done)) });
        });
        req.on('error', reject);
        req.end();
      });

      const timeout = <T>(value: T) =>
        new Promise<T>((resolve) => setTimeout(() => resolve(value), 2_000));
      const closed = await Promise.race([
        app.close().then(() => 'fechou'),
        timeout('preso'),
      ]);
      expect(closed, 'app.close() ficou preso no stream aberto').toBe('fechou');
      expect(
        await Promise.race([
          streamClosed.then(() => 'caiu'),
          timeout('aberto'),
        ]),
      ).toBe('caiu');
    } finally {
      req.destroy();
      await testPrisma.$disconnect();
    }
  });
});
