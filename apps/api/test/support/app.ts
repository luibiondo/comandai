import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { APP_OPTIONS, configureApp } from '../../src/configure-app.js';
import { setupSwagger } from '../../src/swagger.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { testPrisma } from './db.js';
import { TEST_DATABASE_URL } from './test-database-url.js';

export { PASSWORD } from './db.js';

/** URL do banco de teste com o `TimeZone` da sessão do Postgres trocado. */
export function databaseUrlWithSessionTimeZone(timeZone: string): string {
  const url = new URL(TEST_DATABASE_URL);
  url.searchParams.set('options', `-c TimeZone=${timeZone}`);
  return url.toString();
}

export interface TestAppOptions {
  /**
   * `TimeZone` da sessão do Postgres usada pela API (o padrão do servidor é UTC).
   * Serve para provar que nenhuma consulta depende do fuso da sessão.
   */
  sessionTimeZone?: string;
  /** Ajustes extras no módulo antes de compilar (ex.: trocar um provider). */
  configure?: (builder: TestingModuleBuilder) => void;
}

/** App real (com Swagger), ligado ao banco de teste via DATABASE_URL do vitest. */
export async function createTestApp(
  options: TestAppOptions = {},
): Promise<INestApplication> {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (options.sessionTimeZone) {
    const url = databaseUrlWithSessionTimeZone(options.sessionTimeZone);
    builder.overrideProvider(PrismaService).useFactory({
      factory: () =>
        new PrismaService({
          getOrThrow: () => url,
        } as unknown as ConfigService),
    });
  }
  options.configure?.(builder);
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication(APP_OPTIONS);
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
