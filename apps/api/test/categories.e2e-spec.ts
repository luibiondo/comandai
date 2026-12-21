import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, loginAs } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

describe('Categorias (e2e)', () => {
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
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    email: string,
    body?: unknown,
  ) => {
    const req = request(app.getHttpServer())
      [method](path)
      .set('Authorization', `Bearer ${await loginAs(app, email)}`);
    return body === undefined ? req : req.send(body as object);
  };

  it('lista por sortOrder e nome, com productCount só de ativos', async () => {
    await testPrisma.category.create({
      data: { restaurantId: fx.a.id, name: 'Aperitivos', sortOrder: 1 },
    });
    await testPrisma.product.create({
      data: {
        restaurantId: fx.a.id,
        name: 'Fanta',
        priceCents: 600,
        categoryId: fx.a.categories.drinks,
        isActive: false,
      },
    });
    const res = await call('get', '/categories', fx.a.admin.email);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        id: fx.a.categories.drinks,
        name: 'Bebidas',
        sortOrder: 0,
        productCount: 1,
      },
      {
        id: expect.any(String),
        name: 'Aperitivos',
        sortOrder: 1,
        productCount: 0,
      },
      {
        id: fx.a.categories.food,
        name: 'Pratos',
        sortOrder: 1,
        productCount: 1,
      },
    ]);
  });

  it('cria sem sortOrder: vai para o fim (último + 1)', async () => {
    const res = await call('post', '/categories', fx.a.admin.email, {
      name: '  Sobremesas ',
    });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      name: 'Sobremesas',
      sortOrder: 2,
      productCount: 0,
    });
  });

  it('cria a primeira categoria com sortOrder 0 e aceita sortOrder explícito', async () => {
    await testPrisma.product.deleteMany();
    await testPrisma.category.deleteMany({ where: { restaurantId: fx.a.id } });
    const first = await call('post', '/categories', fx.a.admin.email, {
      name: 'Única',
    });
    expect(first.body.sortOrder).toBe(0);
    const second = await call('post', '/categories', fx.a.admin.email, {
      name: 'Outra',
      sortOrder: 50,
    });
    expect(second.body.sortOrder).toBe(50);
  });

  it('409 CATEGORY_NAME_IN_USE ao criar "bebidas" com "Bebidas" existente', async () => {
    const res = await call('post', '/categories', fx.a.admin.email, {
      name: 'bebidas',
    });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('CATEGORY_NAME_IN_USE');
  });

  it.each([
    ['_ não é curinga', 'A B', 'A_B'],
    ['% não é curinga', 'Promo 500', 'Promo 50%'],
    ['\\ não é escape', 'Pratos_dia', 'Pratos\\_dia'],
  ])(
    'nomes com caracteres de LIKE são comparados literalmente (%s)',
    async (_l, existing, name) => {
      await call('post', '/categories', fx.a.admin.email, {
        name: existing,
      }).then((r) => expect(r.status).toBe(201));
      const created = await call('post', '/categories', fx.a.admin.email, {
        name,
      });
      expect(created.status).toBe(201);
      expect(created.body.name).toBe(name);
      await call(
        'delete',
        `/categories/${created.body.id}`,
        fx.a.admin.email,
      ).then((r) => expect(r.status).toBe(204));

      // Renomear também compara literalmente.
      const renamed = await call(
        'patch',
        `/categories/${fx.a.categories.drinks}`,
        fx.a.admin.email,
        { name },
      );
      expect(renamed.status).toBe(200);

      // O mesmo nome em outra caixa continua colidindo.
      const clash = await call('post', '/categories', fx.a.admin.email, {
        name: name.toUpperCase(),
      });
      expect(clash.status).toBe(409);
      expect(clash.body.code).toBe('CATEGORY_NAME_IN_USE');
    },
  );

  it('mesmo nome em outro restaurante é permitido', async () => {
    const res = await call('post', '/categories', fx.b.admin.email, {
      name: 'Bebidas',
    });
    expect(res.status).toBe(201);
  });

  it('PATCH renomeia, reordena; renomear para o próprio nome passa; conflito dá 409', async () => {
    const id = fx.a.categories.drinks;
    const same = await call('patch', `/categories/${id}`, fx.a.admin.email, {
      name: 'BEBIDAS',
    });
    expect(same.status).toBe(200);
    expect(same.body).toMatchObject({ name: 'BEBIDAS', sortOrder: 0 });

    const order = await call('patch', `/categories/${id}`, fx.a.admin.email, {
      sortOrder: 9,
    });
    expect(order.body).toMatchObject({ name: 'BEBIDAS', sortOrder: 9 });

    const clash = await call('patch', `/categories/${id}`, fx.a.admin.email, {
      name: 'pratos',
    });
    expect(clash.status).toBe(409);
    expect(clash.body.code).toBe('CATEGORY_NAME_IN_USE');
  });

  it.each([
    ['corpo vazio', {}],
    ['nome vazio', { name: '  ' }],
    ['sortOrder negativo', { sortOrder: -1 }],
    ['sortOrder 10000', { sortOrder: 10000 }],
  ])('PATCH 400 para %s', async (_l, body) => {
    const res = await call(
      'patch',
      `/categories/${fx.a.categories.drinks}`,
      fx.a.admin.email,
      body,
    );
    expect(res.status).toBe(400);
  });

  it('POST 400 sem nome', async () => {
    expect(
      (await call('post', '/categories', fx.a.admin.email, {})).status,
    ).toBe(400);
  });

  it('DELETE 204; produtos ficam com categoryId null no /catalog', async () => {
    const res = await call(
      'delete',
      `/categories/${fx.a.categories.drinks}`,
      fx.a.admin.email,
    );
    expect(res.status).toBe(204);
    const catalog = await call('get', '/catalog', fx.a.admin.email);
    const coke = catalog.body.products.find(
      (p: { id: string }) => p.id === fx.a.products.coke,
    );
    expect(coke.categoryId).toBeNull();
    expect(
      catalog.body.categories.some(
        (c: { id: string }) => c.id === fx.a.categories.drinks,
      ),
    ).toBe(false);
  });

  it('404 CATEGORY_NOT_FOUND para categoria de B (PATCH/DELETE) e inexistente', async () => {
    const other = await testPrisma.category.create({
      data: { restaurantId: fx.b.id, name: 'De B' },
    });
    for (const [method, body] of [
      ['patch', { name: 'X' }],
      ['delete', undefined],
    ] as const) {
      const res = await call(
        method,
        `/categories/${other.id}`,
        fx.a.admin.email,
        body,
      );
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('CATEGORY_NOT_FOUND');
    }
    expect(
      await testPrisma.category.findUnique({ where: { id: other.id } }),
    ).not.toBeNull();
    const missing = await call(
      'delete',
      '/categories/019a0000-0000-7000-8000-000000000000',
      fx.a.admin.email,
    );
    expect(missing.status).toBe(404);
  });

  it('403 para EMPLOYEE em todas as rotas, sem alterar nada', async () => {
    const id = fx.a.categories.drinks;
    const email = fx.a.employee.email;
    expect((await call('get', '/categories', email)).status).toBe(403);
    expect(
      (await call('post', '/categories', email, { name: 'X' })).status,
    ).toBe(403);
    expect(
      (await call('patch', `/categories/${id}`, email, { name: 'X' })).status,
    ).toBe(403);
    expect((await call('delete', `/categories/${id}`, email)).status).toBe(403);
    expect(
      await testPrisma.category.count({ where: { restaurantId: fx.a.id } }),
    ).toBe(2);
  });

  it('401 sem login', async () => {
    await request(app.getHttpServer()).get('/categories').expect(401);
  });
});
