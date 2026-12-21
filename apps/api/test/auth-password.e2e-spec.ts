import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { verifyPassword } from '../src/auth/password.js';
import { errorResponseSchema } from '../src/common/domain-error.js';
import { createTestApp, loginAs, PASSWORD } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';

/*
 * POST /auth/login tem limite de 5 tentativas por minuto por IP + e-mail, e o
 * contador vive no app (compartilhado por todo o arquivo). Este arquivo faz no
 * máximo 4 logins reais com admin@a.test e 1 com garcom@a.test.
 */
describe('Troca da própria senha (e2e)', () => {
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

  const realLogin = (email: string, password = PASSWORD) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });
  const refresh = (refreshToken: string) =>
    request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken });
  const changePassword = (accessToken: string, body: unknown) =>
    request(app.getHttpServer())
      .patch('/auth/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body as object);

  it('senha atual errada → 400 INVALID_CURRENT_PASSWORD, nada muda', async () => {
    const session = await realLogin(fx.a.employee.email).expect(200);

    const res = await changePassword(session.body.accessToken, {
      currentPassword: 'nao-e-essa',
      newPassword: 'senha-nova-do-garcom',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_CURRENT_PASSWORD');

    const user = await testPrisma.user.findUniqueOrThrow({
      where: { id: fx.a.employee.id },
    });
    await expect(verifyPassword(PASSWORD, user.passwordHash)).resolves.toBe(
      true,
    );
    await refresh(session.body.refreshToken).expect(200);
  });

  it('senha certa → 200 com tokens novos; as outras sessões caem', async () => {
    const thisDevice = await realLogin(fx.a.admin.email).expect(200);
    const otherDevice = await realLogin(fx.a.admin.email).expect(200);

    const res = await changePassword(thisDevice.body.accessToken, {
      currentPassword: PASSWORD,
      newPassword: 'senha-nova-da-dona',
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ tokenType: 'Bearer' });
    expect(typeof res.body.accessToken).toBe('string');
    expect(typeof res.body.expiresIn).toBe('number');
    expect(res.body.refreshToken).not.toBe(thisDevice.body.refreshToken);

    // Os tokens novos funcionam.
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    await refresh(res.body.refreshToken).expect(200);

    // As sessões anteriores (inclusive a deste aparelho) caem, e o access token antigo também.
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${thisDevice.body.accessToken}`)
      .expect(401);
    await refresh(thisDevice.body.refreshToken).expect(401);
    await refresh(otherDevice.body.refreshToken).expect(401);

    await realLogin(fx.a.admin.email).expect(401);
    await realLogin(fx.a.admin.email, 'senha-nova-da-dona').expect(200);
  });

  it('400 com senha nova curta ou campos faltando', async () => {
    const token = await loginAs(app, fx.a.employee.email);
    expect(
      (
        await changePassword(token, {
          currentPassword: PASSWORD,
          newPassword: 'curta',
        })
      ).status,
    ).toBe(400);
    expect(
      (await changePassword(token, { newPassword: 'senha-nova-longa' })).status,
    ).toBe(400);
  });

  it('401 sem token', async () => {
    await request(app.getHttpServer())
      .patch('/auth/me/password')
      .send({ currentPassword: PASSWORD, newPassword: 'senha-nova-longa' })
      .expect(401);
  });

  it('limita tentativas por usuário: a 6ª no minuto é 429', async () => {
    const token = await loginAs(app, fx.b.admin.email);
    const body = { currentPassword: 'chute', newPassword: 'senha-nova-longa' };
    for (let i = 0; i < 5; i++) {
      expect((await changePassword(token, body)).status).toBe(400);
    }
    const limited = await changePassword(token, body);
    expect(limited.status).toBe(429);
    expect(errorResponseSchema.parse(limited.body).code).toBe(
      'TOO_MANY_REQUESTS',
    );

    // O limite é por usuário: outro usuário no mesmo IP não é afetado.
    const other = await loginAs(app, fx.a.employee.email);
    expect((await changePassword(other, body)).status).toBe(400);
  });

  it('contrato: rota documentada com TokenResponse e ErrorResponse', async () => {
    const doc = (
      await request(app.getHttpServer()).get('/docs/json').expect(200)
    ).body;
    const op = doc.paths['/auth/me/password'].patch;
    expect(op.security).toEqual([{ bearer: [] }]);
    expect(JSON.stringify(op.responses['200'])).toContain(
      '#/components/schemas/TokenResponse',
    );
    for (const status of ['400', '401']) {
      expect(JSON.stringify(op.responses[status]), status).toContain(
        '#/components/schemas/ErrorResponse',
      );
    }
    expect(op.responses['429']).toBeDefined();
    expect(Object.keys(doc.components.schemas)).toContain(
      'ChangeOwnPasswordRequest',
    );
  });
});
