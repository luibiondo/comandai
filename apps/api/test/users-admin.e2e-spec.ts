import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AuthService } from '../src/auth/auth.service.js';
import { verifyPassword } from '../src/auth/password.js';
import { UsersService } from '../src/users/users.service.js';
import { createTestApp, loginAs, PASSWORD } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';
import { uuidv7 } from './support/ids.js';
import { holdTransaction } from './support/locks.js';

/*
 * POST /auth/login tem limite de 5 tentativas por minuto por IP + e-mail, e o
 * contador vive no app (compartilhado por todo o arquivo). Este arquivo faz no
 * máximo 4 logins reais com garcom@a.test e nenhum com os outros e-mails.
 */
describe('Equipe, gestão (e2e)', () => {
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
  const realLogin = (email: string, password = PASSWORD) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });
  const refresh = (refreshToken: string) =>
    request(app.getHttpServer()).post('/auth/refresh').send({ refreshToken });

  describe('PATCH /users/:id', () => {
    it('muda nome e papel e devolve o User sem passwordHash', async () => {
      const res = await call('patch', `/users/${fx.a.employee.id}`, admin(), {
        name: '  Garçom Promovido ',
        role: 'ADMIN',
      });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: fx.a.employee.id,
        restaurantId: fx.a.id,
        name: 'Garçom Promovido',
        email: fx.a.employee.email,
        role: 'ADMIN',
        isActive: true,
      });
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('desativar derruba as sessões: refresh e access token passam a dar 401', async () => {
      const session = await realLogin(fx.a.employee.email).expect(200);

      const res = await call('patch', `/users/${fx.a.employee.id}`, admin(), {
        isActive: false,
      });
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(false);

      await refresh(session.body.refreshToken).expect(401);
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${session.body.accessToken}`)
        .expect(401);
      const live = await testPrisma.refreshToken.count({
        where: { userId: fx.a.employee.id, revokedAt: null },
      });
      expect(live).toBe(0);
    });

    it('reativar não ressuscita o access token emitido antes da desativação', async () => {
      const before = await loginAs(app, fx.a.employee.email);
      for (const isActive of [false, true]) {
        const res = await call('patch', `/users/${fx.a.employee.id}`, admin(), {
          isActive,
        });
        expect(res.status).toBe(200);
      }
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${before}`)
        .expect(401);
    });

    it('reativar volta a permitir o acesso', async () => {
      await testPrisma.user.update({
        where: { id: fx.a.employee.id },
        data: { isActive: false },
      });
      const res = await call('patch', `/users/${fx.a.employee.id}`, admin(), {
        isActive: true,
      });
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(true);
    });

    it('409 SELF_LOCKOUT ao mudar o próprio papel ou se desativar', async () => {
      for (const body of [{ role: 'EMPLOYEE' }, { isActive: false }]) {
        const res = await call('patch', `/users/${fx.a.admin.id}`, admin(), {
          name: 'Outro nome',
          ...body,
        });
        expect(res.status, JSON.stringify(body)).toBe(409);
        expect(res.body.code).toBe('SELF_LOCKOUT');
      }
      const me = await testPrisma.user.findUniqueOrThrow({
        where: { id: fx.a.admin.id },
      });
      expect(me).toMatchObject({
        name: 'Dona A',
        role: 'ADMIN',
        isActive: true,
      });
    });

    it('o próprio ADMIN pode mudar o nome (e mandar o mesmo papel/isActive=true)', async () => {
      const res = await call('patch', `/users/${fx.a.admin.id}`, admin(), {
        name: 'Dona Renomeada',
        role: 'ADMIN',
        isActive: true,
      });
      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Dona Renomeada');
    });

    it('404 USER_NOT_FOUND para usuário de outro restaurante ou inexistente', async () => {
      for (const id of [fx.b.admin.id, uuidv7()]) {
        const res = await call('patch', `/users/${id}`, admin(), {
          name: 'Invasor',
        });
        expect(res.status).toBe(404);
        expect(res.body.code).toBe('USER_NOT_FOUND');
      }
      const other = await testPrisma.user.findUniqueOrThrow({
        where: { id: fx.b.admin.id },
      });
      expect(other.name).toBe('Dono B');
    });

    it('400 com corpo vazio, campo inválido ou id que não é UUID', async () => {
      const id = fx.a.employee.id;
      expect((await call('patch', `/users/${id}`, admin(), {})).status).toBe(
        400,
      );
      expect(
        (await call('patch', `/users/${id}`, admin(), { name: '   ' })).status,
      ).toBe(400);
      expect(
        (await call('patch', `/users/${id}`, admin(), { role: 'DONO' })).status,
      ).toBe(400);
      expect(
        (await call('patch', '/users/abc', admin(), { name: 'X' })).status,
      ).toBe(400);
    });

    describe('o restaurante nunca fica sem ADMIN ativo (D12)', () => {
      // O garçom do fixture vira um segundo ADMIN.
      const promoteEmployee = () =>
        testPrisma.user.update({
          where: { id: fx.a.employee.id },
          data: { role: 'ADMIN' },
        });
      const activeAdmins = () =>
        testPrisma.user.count({
          where: { restaurantId: fx.a.id, role: 'ADMIN', isActive: true },
        });

      it('com dois ADMINs, um rebaixa ou desativa o outro', async () => {
        await promoteEmployee();
        const res = await call('patch', `/users/${fx.a.employee.id}`, admin(), {
          role: 'EMPLOYEE',
        });
        expect(res.status).toBe(200);
        expect(await activeAdmins()).toBe(1);
      });

      it('409 LAST_ADMIN ao rebaixar ou desativar o último ADMIN ativo', async () => {
        // Chamada direta ao serviço: pela API quem chama é sempre um ADMIN
        // ativo, então só uma corrida chega aqui (ver o teste abaixo).
        const caller = {
          id: fx.a.employee.id,
          restaurantId: fx.a.id,
          name: 'Garçom A',
          email: fx.a.employee.email,
          role: 'ADMIN' as const,
        };
        const users = app.get(UsersService);
        for (const body of [
          { role: 'EMPLOYEE' as const },
          { isActive: false },
        ]) {
          await expect(
            users.update(caller, fx.a.admin.id, body),
          ).rejects.toMatchObject({ code: 'LAST_ADMIN' });
        }
        expect(await activeAdmins()).toBe(1);
      });

      it('dois ADMINs se rebaixando ao mesmo tempo: um passa, o outro dá 409 LAST_ADMIN', async () => {
        await promoteEmployee();
        // Segura as linhas dos dois ADMINs para as duas requisições correrem juntas.
        const hold = await holdTransaction(
          (tx) =>
            tx.$queryRaw`SELECT id FROM users WHERE restaurant_id = ${fx.a.id}::uuid AND role = 'ADMIN' ORDER BY id FOR UPDATE`,
        );
        const first = call('patch', `/users/${fx.a.employee.id}`, admin(), {
          role: 'EMPLOYEE',
        }).then((r) => r);
        const second = call(
          'patch',
          `/users/${fx.a.admin.id}`,
          fx.a.employee.email,
          { isActive: false },
        ).then((r) => r);
        await hold.waitUntilBlocking(2);
        await hold.commit();

        const outcomes = (await Promise.all([first, second])).map((r) =>
          r.status === 409 ? `409 ${r.body.code}` : String(r.status),
        );
        expect(outcomes).toHaveLength(2);
        expect(outcomes).toEqual(
          expect.arrayContaining(['200', '409 LAST_ADMIN']),
        );
        expect(await activeAdmins()).toBe(1);
      });
    });

    it('o lock dos ADMINs não bloqueia inserts com FK (FOR KEY SHARE de refresh token, comanda...)', async () => {
      await testPrisma.user.update({
        where: { id: fx.a.employee.id },
        data: { role: 'ADMIN' },
      });
      // `FOR KEY SHARE` é o lock que um INSERT com FK para `users` toma na linha
      // referenciada; ele não pode esperar o lock de serialização dos rebaixamentos.
      const hold = await holdTransaction(
        (tx) =>
          tx.$queryRaw`SELECT id FROM users WHERE restaurant_id = ${fx.a.id}::uuid AND role = 'ADMIN' ORDER BY id FOR KEY SHARE`,
      );
      try {
        const patch = call('patch', `/users/${fx.a.employee.id}`, admin(), {
          role: 'EMPLOYEE',
        }).then((r) => r.status);
        const outcome = await Promise.race([
          patch,
          new Promise<string>((resolve) =>
            setTimeout(() => resolve('bloqueado'), 1_500),
          ),
        ]);
        expect(outcome).toBe(200);
      } finally {
        await hold.commit();
      }
    });

    it('403 para EMPLOYEE, sem alterar nada', async () => {
      const res = await call(
        'patch',
        `/users/${fx.a.admin.id}`,
        fx.a.employee.email,
        { role: 'EMPLOYEE' },
      );
      expect(res.status).toBe(403);
      const target = await testPrisma.user.findUniqueOrThrow({
        where: { id: fx.a.admin.id },
      });
      expect(target.role).toBe('ADMIN');
    });
  });

  describe('POST /users', () => {
    it('e-mail repetido (qualquer caixa) → 409 EMAIL_IN_USE', async () => {
      const res = await call('post', '/users', admin(), {
        name: 'Clone',
        email: 'GARCOM@a.test',
        password: 'senha-do-clone',
        role: 'EMPLOYEE',
      });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('EMAIL_IN_USE');
    });
  });

  describe('POST /users/:id/password', () => {
    it('o access token emitido antes do reset deixa de valer na hora', async () => {
      const before = await loginAs(app, fx.a.employee.email);
      const res = await call(
        'post',
        `/users/${fx.a.employee.id}/password`,
        admin(),
        { password: 'senha-nova-do-garcom' },
      );
      expect(res.status).toBe(204);
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${before}`)
        .expect(401);
      // Token novo (com a versão atual) funciona.
      await request(app.getHttpServer())
        .get('/auth/me')
        .set(
          'Authorization',
          `Bearer ${await loginAs(app, fx.a.employee.email)}`,
        )
        .expect(200);
    });

    describe('refresh concorrente com o reset', () => {
      // Segura a linha do usuário para enfileirar as duas requisições numa ordem conhecida.
      const holdUserRow = () =>
        holdTransaction(
          (tx) =>
            tx.$queryRaw`SELECT id FROM users WHERE id = ${fx.a.employee.id}::uuid FOR UPDATE`,
        );
      const resetPassword = async () =>
        call('post', `/users/${fx.a.employee.id}/password`, admin(), {
          password: 'senha-nova-do-garcom',
        });
      const liveTokens = () =>
        testPrisma.refreshToken.count({
          where: { userId: fx.a.employee.id, revokedAt: null },
        });

      it('refresh na frente: o token que ele emitiu é revogado pelo reset', async () => {
        const session = await app
          .get(AuthService)
          .issueSession(fx.a.employee.id);
        const hold = await holdUserRow();

        const refreshing = refresh(session.refreshToken).then((r) => r);
        await hold.waitUntilBlocking(1);
        const resetting = resetPassword().then((r) => r);
        await hold.waitUntilBlocking(2);
        await hold.commit();

        const [refreshed, reset] = await Promise.all([refreshing, resetting]);
        expect(reset.status).toBe(204);
        expect(refreshed.status).toBe(200);
        expect(await liveTokens()).toBe(0);
        await refresh(refreshed.body.refreshToken).expect(401);
        await request(app.getHttpServer())
          .get('/auth/me')
          .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
          .expect(401);
      });

      it('reset na frente: o refresh que esperava dá 401', async () => {
        const session = await app
          .get(AuthService)
          .issueSession(fx.a.employee.id);
        const hold = await holdUserRow();

        const resetting = resetPassword().then((r) => r);
        await hold.waitUntilBlocking(1);
        const refreshing = refresh(session.refreshToken).then((r) => r);
        await hold.waitUntilBlocking(2);
        await hold.commit();

        const [reset, refreshed] = await Promise.all([resetting, refreshing]);
        expect(reset.status).toBe(204);
        expect(refreshed.status).toBe(401);
        expect(await liveTokens()).toBe(0);
      });
    });

    it('204: a senha nova vale, a antiga não, e as sessões antigas caem', async () => {
      const old = await realLogin(fx.a.employee.email).expect(200);

      const res = await call(
        'post',
        `/users/${fx.a.employee.id}/password`,
        admin(),
        { password: 'senha-nova-do-garcom' },
      );
      expect(res.status).toBe(204);
      expect(res.body).toEqual({});

      await refresh(old.body.refreshToken).expect(401);
      await realLogin(fx.a.employee.email).expect(401);
      await realLogin(fx.a.employee.email, 'senha-nova-do-garcom').expect(200);
    });

    it('409 SELF_LOCKOUT no próprio id', async () => {
      const res = await call(
        'post',
        `/users/${fx.a.admin.id}/password`,
        admin(),
        { password: 'senha-nova-da-dona' },
      );
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('SELF_LOCKOUT');
      const me = await testPrisma.user.findUniqueOrThrow({
        where: { id: fx.a.admin.id },
      });
      await expect(verifyPassword(PASSWORD, me.passwordHash)).resolves.toBe(
        true,
      );
    });

    it('404 USER_NOT_FOUND para usuário de outro restaurante', async () => {
      const res = await call(
        'post',
        `/users/${fx.b.admin.id}/password`,
        admin(),
        { password: 'senha-invasora' },
      );
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('USER_NOT_FOUND');
      const other = await testPrisma.user.findUniqueOrThrow({
        where: { id: fx.b.admin.id },
      });
      await expect(verifyPassword(PASSWORD, other.passwordHash)).resolves.toBe(
        true,
      );
    });

    it('400 com senha curta ou corpo vazio', async () => {
      const path = `/users/${fx.a.employee.id}/password`;
      expect(
        (await call('post', path, admin(), { password: 'curta' })).status,
      ).toBe(400);
      expect((await call('post', path, admin(), {})).status).toBe(400);
    });

    it('403 para EMPLOYEE', async () => {
      const res = await call(
        'post',
        `/users/${fx.a.admin.id}/password`,
        fx.a.employee.email,
        { password: 'senha-tomada' },
      );
      expect(res.status).toBe(403);
    });
  });

  it('contrato: rotas novas documentadas com ErrorResponse e DTOs nomeados', async () => {
    const doc = (
      await request(app.getHttpServer()).get('/docs/json').expect(200)
    ).body;
    const patch = doc.paths['/users/{id}'].patch.responses;
    for (const status of ['400', '401', '403', '404', '409']) {
      expect(JSON.stringify(patch[status]), `PATCH ${status}`).toContain(
        '#/components/schemas/ErrorResponse',
      );
    }
    expect(JSON.stringify(patch['200'])).toContain('#/components/schemas/User');
    const setPassword = doc.paths['/users/{id}/password'].post.responses;
    expect(setPassword['204']).toBeDefined();
    for (const status of ['400', '401', '403', '404', '409']) {
      expect(
        JSON.stringify(setPassword[status]),
        `password ${status}`,
      ).toContain('#/components/schemas/ErrorResponse');
    }
    expect(JSON.stringify(doc.paths['/users'].post.responses['409'])).toContain(
      '#/components/schemas/ErrorResponse',
    );
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining(['UpdateUserRequest', 'SetPasswordRequest']),
    );
  });
});
