import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.js';

/**
 * Opções de criação do app, comuns à API real e aos testes e2e.
 * `forceCloseConnections`: no desligamento, derruba as conexões abertas (os
 * streams SSE de `/events` nunca terminam sozinhos e travariam o `app.close()`).
 */
export const APP_OPTIONS = {
  forceCloseConnections: true,
} satisfies NestApplicationOptions;

/** Configuração HTTP comum à API real (`main.ts`) e aos testes e2e. */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.enableCors({
    origin: config.get('WEB_ORIGINS', { infer: true }),
    credentials: false,
  });
}
