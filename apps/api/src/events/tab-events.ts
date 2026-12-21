import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { filter, map, Subject, type Observable } from 'rxjs';
import { z } from 'zod';

/** Intervalo (ms) do comentário de heartbeat do SSE. Token injetável para os testes. */
export const SSE_HEARTBEAT_MS = 'SSE_HEARTBEAT_MS';

/** Padrão do heartbeat: abaixo do timeout ocioso comum de proxies (30 s a 60 s). */
export const DEFAULT_SSE_HEARTBEAT_MS = 25_000;

export const TAB_EVENT_TYPES = [
  'tab.opened',
  'tab.updated',
  'tab.items_added',
  'tab.item_canceled',
  'tab.closed',
  'tab.canceled',
  'tab.reopened',
] as const;

export type TabEventType = (typeof TAB_EVENT_TYPES)[number];

export const tabEventSchema = z
  .object({
    type: z.enum(TAB_EVENT_TYPES).meta({
      description:
        'O que aconteceu com a comanda; o mesmo valor vai na linha `event:` do SSE.',
    }),
    tabId: z.uuid(),
    at: z.iso.datetime().meta({
      description:
        'Quando o aviso foi emitido, logo depois do commit da alteração (ISO 8601, UTC).',
    }),
  })
  .meta({
    id: 'TabEvent',
    description:
      'Aviso de que a comanda mudou. Só leva o id: o cliente busca o detalhe em `GET /tabs/:id`.',
  });

export type TabEvent = z.infer<typeof tabEventSchema>;

/** Nome do evento interno (EventEmitter2) que leva os avisos de comanda. */
const TAB_EVENT_CHANNEL = 'tabs.changed';

interface TabEventEnvelope {
  restaurantId: string;
  event: TabEvent;
}

/**
 * Publica as alterações de comanda. Chame só depois do commit da transação e
 * só quando algo mudou (reenvio idempotente não publica).
 */
@Injectable()
export class TabEventsPublisher {
  private readonly logger = new Logger(TabEventsPublisher.name);

  constructor(private readonly emitter: EventEmitter2) {}

  publish(restaurantId: string, type: TabEventType, tabId: string): void {
    const envelope: TabEventEnvelope = {
      restaurantId,
      event: { type, tabId, at: new Date().toISOString() },
    };
    try {
      this.emitter.emit(TAB_EVENT_CHANNEL, envelope);
    } catch (error) {
      // A escrita já foi gravada: falha ao avisar não pode virar erro da requisição.
      this.logger.error(error);
    }
  }
}

/**
 * Ponte entre o EventEmitter2 e os streams SSE: um único ouvinte no emitter
 * (sem limite de listeners por conexão) que repassa para um `Subject`.
 * Eventos em memória: vale para uma instância da API (D17).
 */
@Injectable()
export class TabEventsStream {
  private readonly events = new Subject<TabEventEnvelope>();

  @OnEvent(TAB_EVENT_CHANNEL)
  handle(envelope: TabEventEnvelope): void {
    this.events.next(envelope);
  }

  /** Só os eventos do restaurante. */
  forRestaurant(restaurantId: string): Observable<TabEvent> {
    return this.events.pipe(
      filter((envelope) => envelope.restaurantId === restaurantId),
      map((envelope) => envelope.event),
    );
  }
}
