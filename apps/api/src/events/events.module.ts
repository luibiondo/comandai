import { Module } from '@nestjs/common';
import { EventsController } from './events.controller.js';
import {
  DEFAULT_SSE_HEARTBEAT_MS,
  SSE_HEARTBEAT_MS,
  TabEventsPublisher,
  TabEventsStream,
} from './tab-events.js';

/**
 * Tempo real (D17): `GET /events` por SSE. Depende do `EventEmitterModule`
 * registrado no `AppModule`.
 */
@Module({
  controllers: [EventsController],
  providers: [
    TabEventsPublisher,
    TabEventsStream,
    { provide: SSE_HEARTBEAT_MS, useValue: DEFAULT_SSE_HEARTBEAT_MS },
  ],
  exports: [TabEventsPublisher],
})
export class EventsModule {}
