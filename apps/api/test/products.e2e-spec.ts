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

describe('Produtos (e2e)', () => {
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
  const names = (body: { name: string }[]) => body.map((p) => p.name);

  describe('GET /products', () => {
    it('exige login', async () => {
      await request(app.getHttpServer()).get('/products').expect(401);
    });

    it('lista todos, inclusive inativos, por nome e só do restaurante', async () => {
      const res = await call('get', '/products', admin());
      expect(res.status).toBe(200);
      expect(names(res.body)).toEqual(['Antigo', 'Coca', 'Filé', 'Suco']);
      const coke = res.body.find((p: { name: string }) => p.name === 'Coca');
      expect(coke).toEqual({
        id: fx.a.products.coke,
        categoryId: fx.a.categories.drinks,
        name: 'Coca',
        description: null,
        priceCents: 700,
        isActive: true,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it('filtra por active=false e active=true', async () => {
      const off = await call('get', '/products?active=false', admin());
      expect(names(off.body)).toEqual(['Antigo']);
      const on = await call('get', '/products?active=true', admin());
      expect(names(on.body)).toEqual(['Coca', 'Filé', 'Suco']);
    });

    it('filtra por categoryId', async () => {
      const res = await call(
        'get',
        `/products?categoryId=${fx.a.categories.drinks}`,
        admin(),
      );
      expect(names(res.body)).toEqual(['Coca']);
    });

    it('filtra por q ignorando maiúsculas (acentos não são normalizados)', async () => {
      const res = await call('get', '/products?q=FIL', admin());
      expect(names(res.body)).toEqual(['Filé']);
      const none = await call('get', '/products?q=file', admin());
      expect(none.body).toEqual([]);
    });

    it('q trata %, _ e \\ como texto, não como curinga', async () => {
      await testPrisma.product.create({
        data: { restaurantId: fx.a.id, name: 'Chopp 50% off', priceCents: 900 },
      });
      for (const [q, expected] of [
        ['%', ['Chopp 50% off']],
        ['_', []],
        ['50%', ['Chopp 50% off']],
        ['\\', []],
      ] as const) {
        const res = await call(
          'get',
          `/products?q=${encodeURIComponent(q)}`,
          admin(),
        );
        expect(res.status, q).toBe(200);
        expect(names(res.body), q).toEqual(expected);
      }
    });

    it('400 com filtro inválido', async () => {
      await call('get', '/products?active=talvez', admin()).then((r) =>
        expect(r.status).toBe(400),
      );
      await call('get', '/products?categoryId=x', admin()).then((r) =>
        expect(r.status).toBe(400),
      );
    });

    it('403 para EMPLOYEE', async () => {
      const res = await call('get', '/products', fx.a.employee.email);
      expect(res.status).toBe(403);
    });
  });

  describe('POST /products', () => {
    it('cria com categoria', async () => {
      const res = await call('post', '/products', admin(), {
        name: '  Chopp ',
        description: ' gelado ',
        priceCents: 1200,
        categoryId: fx.a.categories.drinks,
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        name: 'Chopp',
        description: 'gelado',
        priceCents: 1200,
        categoryId: fx.a.categories.drinks,
        isActive: true,
      });
      const row = await testPrisma.product.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(row.restaurantId).toBe(fx.a.id);
    });

    it('cria sem categoria nem descrição', async () => {
      const res = await call('post', '/products', admin(), {
        name: 'Água',
        priceCents: 0,
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        categoryId: null,
        description: null,
        priceCents: 0,
      });
    });

    it('404 CATEGORY_NOT_FOUND com categoria de outro restaurante', async () => {
      const other = await testPrisma.category.create({
        data: { restaurantId: fx.b.id, name: 'Outra', sortOrder: 0 },
      });
      const res = await call('post', '/products', admin(), {
        name: 'X',
        priceCents: 100,
        categoryId: other.id,
      });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('CATEGORY_NOT_FOUND');
      expect(await testPrisma.product.count({ where: { name: 'X' } })).toBe(0);
    });

    it('400 com preço negativo, nome vazio ou corpo sem preço', async () => {
      for (const body of [
        { name: 'X', priceCents: -1 },
        { name: 'X', priceCents: 10_000_001 },
        { name: 'X', priceCents: 1.5 },
        { name: '  ', priceCents: 100 },
        { name: 'X' },
      ]) {
        const res = await call('post', '/products', admin(), body);
        expect(res.status).toBe(400);
      }
    });

    it('403 para EMPLOYEE', async () => {
      const res = await call('post', '/products', fx.a.employee.email, {
        name: 'X',
        priceCents: 100,
      });
      expect(res.status).toBe(403);
    });
  });

  describe('PATCH /products/:id', () => {
    const patch = (id: string, body: unknown, email = admin()) =>
      call('patch', `/products/${id}`, email, body);

    it('muda o preço sem alterar itens já lançados', async () => {
      const tab = await createTab(fx, { number: 1 });
      await request(app.getHttpServer())
        .post(`/tabs/${tab.id}/items`)
        .set(
          'Authorization',
          `Bearer ${await loginAs(app, fx.a.employee.email)}`,
        )
        .send({
          items: [{ id: uuidv7(), productId: fx.a.products.coke, quantity: 1 }],
        })
        .expect(201);

      const res = await patch(fx.a.products.coke, { priceCents: 900 });
      expect(res.status).toBe(200);
      expect(res.body.priceCents).toBe(900);

      const item = await testPrisma.tabItem.findFirstOrThrow({
        where: { tabId: tab.id },
      });
      expect(item.unitPriceCents).toBe(700);
    });

    it('isActive=false tira do /catalog', async () => {
      const res = await patch(fx.a.products.coke, { isActive: false });
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(false);
      const catalog = await call('get', '/catalog', fx.a.employee.email);
      const ids = catalog.body.products.map((p: { id: string }) => p.id);
      expect(ids).not.toContain(fx.a.products.coke);
    });

    it('categoryId e description null limpam os campos', async () => {
      await patch(fx.a.products.coke, { description: 'forte' });
      const res = await patch(fx.a.products.coke, {
        categoryId: null,
        description: null,
      });
      expect(res.status).toBe(200);
      expect(res.body.categoryId).toBeNull();
      expect(res.body.description).toBeNull();
    });

    it('muda a categoria para outra do restaurante', async () => {
      const res = await patch(fx.a.products.juice, {
        categoryId: fx.a.categories.drinks,
      });
      expect(res.status).toBe(200);
      expect(res.body.categoryId).toBe(fx.a.categories.drinks);
    });

    it('404 CATEGORY_NOT_FOUND com categoria inexistente', async () => {
      const res = await patch(fx.a.products.coke, { categoryId: uuidv7() });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('CATEGORY_NOT_FOUND');
    });

    it('404 PRODUCT_NOT_FOUND para produto de outro restaurante', async () => {
      const res = await patch(fx.b.products.coke, { priceCents: 1 });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('PRODUCT_NOT_FOUND');
      const row = await testPrisma.product.findUniqueOrThrow({
        where: { id: fx.b.products.coke },
      });
      expect(row.priceCents).not.toBe(1);
    });

    it('403 para EMPLOYEE', async () => {
      const res = await patch(
        fx.a.products.coke,
        { priceCents: 1 },
        fx.a.employee.email,
      );
      expect(res.status).toBe(403);
    });

    it('400 com preço negativo, corpo vazio ou id inválido', async () => {
      expect((await patch(fx.a.products.coke, { priceCents: -5 })).status).toBe(
        400,
      );
      expect((await patch(fx.a.products.coke, {})).status).toBe(400);
      expect((await patch('nao-uuid', { priceCents: 1 })).status).toBe(400);
    });
  });

  describe('categoria apagada no meio da gravação', () => {
    // A transação apaga a categoria e fica aberta: a API ainda enxerga a
    // categoria na checagem (MVCC), mas a FK do INSERT/UPDATE espera o commit.
    const holdCategoryDelete = () =>
      holdTransaction((tx) =>
        tx.category.delete({ where: { id: fx.a.categories.food } }),
      );

    it('POST → 404 CATEGORY_NOT_FOUND (não 500)', async () => {
      const hold = await holdCategoryDelete();
      const creating = call('post', '/products', admin(), {
        name: 'Corrida',
        priceCents: 100,
        categoryId: fx.a.categories.food,
      }).then((r) => r);
      await hold.waitUntilBlocking(1);
      await hold.commit();
      const res = await creating;
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('CATEGORY_NOT_FOUND');
    });

    it('PATCH → 404 CATEGORY_NOT_FOUND (não 500)', async () => {
      const hold = await holdCategoryDelete();
      const updating = call(
        'patch',
        `/products/${fx.a.products.coke}`,
        admin(),
        {
          categoryId: fx.a.categories.food,
        },
      ).then((r) => r);
      await hold.waitUntilBlocking(1);
      await hold.commit();
      const res = await updating;
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('CATEGORY_NOT_FOUND');
    });
  });
});
