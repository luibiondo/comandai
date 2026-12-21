import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { APP_OPTIONS, configureApp } from './configure-app.js';
import { setupSwagger } from './swagger.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, APP_OPTIONS);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  configureApp(app);

  // Garante que o onModuleDestroy rode no SIGTERM (fecha o pool do Postgres).
  app.enableShutdownHooks();

  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    setupSwagger(app);
  }

  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
