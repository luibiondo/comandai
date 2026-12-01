import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { hashPassword } from '../src/auth/password.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupSwagger } from '../src/swagger.js';
import { createFakePrisma } from './fake-prisma.js';

const RESTAURANT_A = '019a0000-0000-7000-8000-00000000000a';
const RESTAURANT_B = '019a0000-0000-7000-8000-00000000000b';
const PASSWORD = 'senha-de-teste';

describe('Auth e usuários (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: ReturnType<typeof createFakePrisma>;

  const login = (email: string, password = PASSWORD) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

  const tokenFor = async (email: string) => {
    const res = await login(email).expect(200);
    return res.body.accessToken as string;
  };

  beforeEach(async () => {
    prisma = createFakePrisma();
    const passwordHash = await hashPassword(PASSWORD);
    prisma.addUser({
      restaurantId: RESTAURANT_A,
      name: 'Dona',
      email: 'admin@a.com',
      passwordHash,
      role: 'ADMIN',
    });
    prisma.addUser({
      restaurantId: RESTAURANT_A,
      name: 'Garçom',
      email: 'garcom@a.com',
      passwordHash,
      role: 'EMPLOYEE',
    });
    prisma.addUser({
      restaurantId: RESTAURANT_B,
      name: 'Outro',
      email: 'admin@b.com',
      passwordHash,
      role: 'ADMIN',
    });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    setupSwagger(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /auth/login', () => {
    it('devolve token e usuário com credenciais válidas', async () => {
      const res = await login('ADMIN@a.com').expect(200);
      expect(res.body.tokenType).toBe('Bearer');
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        email: 'admin@a.com',
        role: 'ADMIN',
        restaurantId: RESTAURANT_A,
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('responde 401 com senha errada', async () => {
      await login('admin@a.com', 'errada').expect(401);
    });

    it('responde 400 com corpo inválido, com mensagens em português', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'nao-e-email' })
        .expect(400);
      expect(res.body.message.join(' ')).toMatch(/inválido/i);
    });

    it('responde 429 depois de muitas tentativas para o mesmo e-mail', async () => {
      for (let i = 0; i < 5; i++)
        await login('admin@a.com', 'errada').expect(401);
      await login('admin@a.com', 'errada').expect(429);
      // Outro e-mail do mesmo IP (ex.: outro garçom no Wi-Fi do restaurante) continua podendo entrar.
      await login('garcom@a.com').expect(200);
    });
  });

  describe('GET /auth/me', () => {
    it('responde 401 sem token', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('responde 401 com token inválido', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer token.invalido.aqui')
        .expect(401);
    });

    it('devolve o usuário do token', async () => {
      const token = await tokenFor('garcom@a.com');
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      expect(res.body).toMatchObject({
        email: 'garcom@a.com',
        role: 'EMPLOYEE',
      });
    });

    it('responde 401 se o usuário foi desativado depois do login', async () => {
      const token = await tokenFor('garcom@a.com');
      const garcom = [...prisma.users.values()].find(
        (u) => u.email === 'garcom@a.com',
      )!;
      garcom.isActive = false;
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    });
  });

  describe('/users (só ADMIN)', () => {
    it('responde 403 para EMPLOYEE', async () => {
      const token = await tokenFor('garcom@a.com');
      await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });

    it('lista só os usuários do restaurante do ADMIN, sem hash de senha', async () => {
      const token = await tokenFor('admin@a.com');
      const res = await request(app.getHttpServer())
        .get('/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const emails = (res.body as { email: string }[])
        .map((u) => u.email)
        .sort();
      expect(emails).toEqual(['admin@a.com', 'garcom@a.com']);
      expect(res.body[0].passwordHash).toBeUndefined();
    });

    it('cria usuário no restaurante do ADMIN, e o novo usuário consegue logar', async () => {
      const token = await tokenFor('admin@a.com');
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Novo',
          email: 'novo@a.com',
          password: 'senha-nova-123',
          role: 'EMPLOYEE',
        })
        .expect(201);
      expect(res.body).toMatchObject({
        email: 'novo@a.com',
        restaurantId: RESTAURANT_A,
        role: 'EMPLOYEE',
      });
      expect(res.body.passwordHash).toBeUndefined();
      await login('novo@a.com', 'senha-nova-123').expect(200);
    });

    it('ignora restaurantId enviado no corpo (não cria em outro restaurante)', async () => {
      const token = await tokenFor('admin@a.com');
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'X',
          email: 'x@a.com',
          password: 'senha-nova-123',
          role: 'ADMIN',
          restaurantId: RESTAURANT_B,
        })
        .expect(201);
      expect(res.body.restaurantId).toBe(RESTAURANT_A);
    });

    it('responde 409 com e-mail duplicado e 400 com senha curta', async () => {
      const token = await tokenFor('admin@a.com');
      const post = (body: object) =>
        request(app.getHttpServer())
          .post('/users')
          .set('Authorization', `Bearer ${token}`)
          .send(body);
      await post({
        name: 'Dup',
        email: 'garcom@a.com',
        password: 'senha-nova-123',
        role: 'EMPLOYEE',
      }).expect(409);
      await post({
        name: 'Curta',
        email: 'c@a.com',
        password: '123',
        role: 'EMPLOYEE',
      }).expect(400);
    });
  });

  describe('Swagger', () => {
    it('publica o contrato OpenAPI com bearer auth e os schemas', async () => {
      const res = await request(app.getHttpServer())
        .get('/docs/json')
        .expect(200);
      const doc = res.body;
      expect(doc.components.securitySchemes.bearer).toMatchObject({
        type: 'http',
        scheme: 'bearer',
      });
      expect(doc.paths['/auth/login'].post.requestBody).toBeDefined();
      expect(doc.paths['/auth/login'].post.responses['200']).toBeDefined();
      expect(doc.paths['/users'].post.requestBody).toBeDefined();
      expect(doc.paths['/users'].get.security).toEqual([{ bearer: [] }]);
    });
  });
});
