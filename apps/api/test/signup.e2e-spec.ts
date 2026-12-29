import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { errorResponseSchema } from '../src/common/domain-error.js';
import { configureApp } from '../src/configure-app.js';
import { createTestApp, PASSWORD } from './support/app.js';
import { resetDb, seedFixture, testPrisma } from './support/db.js';

/*
 * POST /auth/signup tem limite de 3 por hora por IP, e o contador vive no app.
 * Por isso cada grupo abaixo sobe o próprio app e respeita esse orçamento.
 */
const body = (overrides: Record<string, unknown> = {}) => ({
  restaurantName: 'Bar do Zé',
  name: 'Zé Silva',
  email: 'Ze@Bar.TEST',
  password: 'senha-do-ze-123',
  ...overrides,
});

async function startApp() {
  await resetDb();
  return createTestApp();
}

describe('Cadastro de restaurante (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  const signup = (payload: unknown) =>
    request(app.getHttpServer())
      .post('/auth/signup')
      .send(payload as object);

  it('cria restaurante e ADMIN, e os tokens funcionam', async () => {
    const res = await signup(body()).expect(201);

    expect(res.body.tokenType).toBe('Bearer');
    expect(res.body.user).toMatchObject({
      name: 'Zé Silva',
      email: 'ze@bar.test',
      role: 'ADMIN',
    });
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const restaurant = await testPrisma.restaurant.findUniqueOrThrow({
      where: { id: res.body.user.restaurantId },
    });
    expect(restaurant).toMatchObject({
      name: 'Bar do Zé',
      serviceFeePercent: 10,
      timezone: 'America/Sao_Paulo',
    });

    const me = await request(app.getHttpServer())
      .get('/restaurant')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(me.body.id).toBe(restaurant.id);

    const refreshed = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: res.body.refreshToken })
      .expect(200);
    expect(refreshed.body.accessToken).toBeTruthy();
  });

  it('e-mail em uso (mesmo com outra caixa) → 409 EMAIL_IN_USE, sem restaurante órfão', async () => {
    const before = await testPrisma.restaurant.count();
    const res = await signup(body({ email: 'ZE@bar.test' }));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_IN_USE');
    expect(await testPrisma.restaurant.count()).toBe(before);
  });

  it('senha curta → 400', async () => {
    const res = await signup(
      body({ email: 'outro@bar.test', password: '123' }),
    );
    expect(res.status).toBe(400);
  });
});

describe('Cadastro de restaurante: limite de tentativas (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('4ª tentativa na mesma hora do mesmo IP → 429', async () => {
    const send = () =>
      request(app.getHttpServer())
        .post('/auth/signup')
        .send({ ...body(), password: '1' });
    for (let i = 0; i < 3; i++) expect((await send()).status).toBe(400);
    const limited = await send();
    expect(limited.status).toBe(429);
    expect(errorResponseSchema.parse(limited.body).code).toBe(
      'TOO_MANY_REQUESTS',
    );
  });

  it('o limite do signup não altera o do login (5 por minuto)', async () => {
    const login = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'ninguem@bar.test', password: 'x' });
    for (let i = 0; i < 5; i++) expect((await login()).status).toBe(401);
    expect((await login()).status).toBe(429);
  });
});

describe('Cadastro de restaurante: isolamento dos limites (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    await resetDb();
    await seedFixture();
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('esgotar o login não bloqueia o signup', async () => {
    const login = () =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'admin@a.test', password: `${PASSWORD}-errada` });
    for (let i = 0; i < 6; i++) await login();
    await request(app.getHttpServer())
      .post('/auth/signup')
      .send(body({ email: 'novo@bar.test' }))
      .expect(201);
  });

  it('esgotar o signup não bloqueia a troca de senha (me/password)', async () => {
    const admin = await testPrisma.user.findUniqueOrThrow({
      where: { email: 'admin@a.test' },
    });
    const { JwtService } = await import('@nestjs/jwt');
    const token = await app
      .get(JwtService)
      .signAsync({ sub: admin.id, ver: admin.sessionVersion });
    for (let i = 0; i < 3; i++) {
      await request(app.getHttpServer())
        .post('/auth/signup')
        .send({ ...body(), password: '1' });
    }
    const res = await request(app.getHttpServer())
      .patch('/auth/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'errada', newPassword: 'senha-nova-123' });
    expect(res.status).toBe(400);
  });
});

describe('IP do cliente atrás de proxy: TRUST_PROXY (e2e)', () => {
  const attempts = async (app: INestApplication, ip: string, times: number) => {
    let status = 0;
    for (let i = 0; i < times; i++) {
      const res = await request(app.getHttpServer())
        .post('/auth/signup')
        .set('X-Forwarded-For', ip)
        .send({ ...body(), password: '1' });
      status = res.status;
    }
    return status;
  };

  it('desligado (padrão): ignora X-Forwarded-For, então ele não burla o limite', async () => {
    const app = await startApp();
    try {
      expect(await attempts(app, '203.0.113.1', 3)).toBe(400);
      expect(await attempts(app, '203.0.113.2', 1)).toBe(429);
    } finally {
      await app.close();
    }
  });

  it('ligado: cada IP tem o próprio limite, e só vale o último da lista', async () => {
    const app = await startApp();
    try {
      app.get(ConfigService).set('TRUST_PROXY', 1);
      configureApp(app);
      expect(await attempts(app, '203.0.113.1', 4)).toBe(429);
      expect(await attempts(app, '203.0.113.2', 1)).toBe(400);
      // IP inventado pelo cliente na frente do que o proxy anotou.
      expect(await attempts(app, '198.51.100.9, 203.0.113.1', 1)).toBe(429);
    } finally {
      await app.close();
    }
  });
});
