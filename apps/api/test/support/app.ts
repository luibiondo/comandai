import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { setupSwagger } from '../../src/swagger.js';
import { testPrisma } from './db.js';

export { PASSWORD } from './db.js';

/** App real (com Swagger), ligado ao banco de teste via DATABASE_URL do vitest. */
export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  setupSwagger(app);
  await app.init();
  return app;
}

/**
 * Access token do usuário, sem passar por POST /auth/login (que tem rate limit
 * de 5 por minuto por IP + e-mail e atrapalharia testes que logam muitas vezes).
 */
export async function loginAs(
  app: INestApplication,
  email: string,
): Promise<string> {
  const user = await testPrisma.user.findUniqueOrThrow({ where: { email } });
  return app
    .get(JwtService)
    .signAsync({ sub: user.id, ver: user.sessionVersion });
}
