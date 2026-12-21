import './config/zod.js';
import { resolve } from 'node:path';
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { CategoriesModule } from './categories/categories.module.js';
import { validateEnv } from './config/env.js';
import { DiningTablesModule } from './dining-tables/dining-tables.module.js';
import { EventsModule } from './events/events.module.js';
import { ProductsModule } from './products/products.module.js';
import { MaintenanceModule } from './maintenance/maintenance.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { RestaurantModule } from './restaurant/restaurant.module.js';
import { TabsModule } from './tabs/tabs.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // O .env fica na raiz do monorepo (mesma profundidade a partir de src/ e de dist/).
      envFilePath: resolve(import.meta.dirname, '../../../.env'),
      validate: validateEnv,
    }),
    // Eventos internos (em memória, síncronos): avisos de comanda para o SSE.
    EventEmitterModule.forRoot(),
    PrismaModule,
    AuthModule,
    UsersModule,
    RestaurantModule,
    CatalogModule,
    CategoriesModule,
    ProductsModule,
    DiningTablesModule,
    TabsModule,
    ReportsModule,
    EventsModule,
    MaintenanceModule,
    // O ScheduleModule é o que dispara os @Cron. Fora dele os jobs ficam inertes, então
    // nos testes (NODE_ENV=test, definido pelo vitest) ele nem é registrado: nenhum job
    // roda sozinho e a limpeza é testada chamando run() direto. NODE_ENV é lido do
    // process.env porque os imports do módulo são avaliados antes do ConfigModule.
    ...(process.env.NODE_ENV === 'test' ? [] : [ScheduleModule.forRoot()]),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Valida (com Zod) todo parâmetro que declara `schema`, ex.: @Body({ schema: loginSchema }).
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
