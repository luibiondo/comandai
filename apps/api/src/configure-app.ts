import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.js';

/** Configuração HTTP comum à API real (`main.ts`) e aos testes e2e. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.enableCors({
    origin: config.get('WEB_ORIGINS', { infer: true }),
    credentials: false,
  });
}
