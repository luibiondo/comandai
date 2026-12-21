import { Controller, Inject, Sse, type MessageEvent } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { interval, map, merge, type Observable } from 'rxjs';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import {
  SSE_HEARTBEAT_MS,
  tabEventSchema,
  TabEventsStream,
} from './tab-events.js';

@ApiTags('events')
@ApiBearerAuth()
@Controller('events')
export class EventsController {
  constructor(
    private readonly stream: TabEventsStream,
    @Inject(SSE_HEARTBEAT_MS) private readonly heartbeatMs: number,
  ) {}

  /**
   * Stream SSE com as alterações de comanda do restaurante de quem chama (D17).
   * O intervalo do heartbeat é por conexão e some quando o cliente desconecta.
   */
  @Sse()
  @ApiOperation({
    summary: 'Alterações de comanda em tempo real (SSE)',
    description:
      'Cada alteração chega como `event: <type>` + `data: TabEvent` (JSON). A cada 25 s vai um comentário (`: heartbeat`) para manter a conexão viva. Autenticação pelo header `Authorization` (use `fetch` com stream, não `EventSource`).',
  })
  @ApiProduces('text/event-stream')
  @ApiOkResponse({
    standardSchema: tabEventSchema,
    description:
      'Stream `text/event-stream`; o `data` de cada evento é um `TabEvent`.',
  })
  // O `@ApiProduces` vale para todas as respostas da rota, mas o 401 sai do
  // guard como JSON: por isso o conteúdo vai explícito, apontando para o
  // componente `ErrorResponse` (registrado pelas outras rotas via
  // `errorResponseSchema`).
  @ApiUnauthorizedResponse({
    description: 'Sem token ou token inválido (antes de abrir o stream).',
    content: {
      'application/json': { schema: { $ref: getSchemaPath('ErrorResponse') } },
    },
  })
  events(@CurrentUser() user: AuthUser): Observable<MessageEvent> {
    const tabEvents = this.stream
      .forRestaurant(user.restaurantId)
      .pipe(map((event): MessageEvent => ({ type: event.type, data: event })));
    const heartbeat = interval(this.heartbeatMs).pipe(
      map((): MessageEvent => ({ comment: 'heartbeat' })),
    );
    return merge(tabEvents, heartbeat);
  }
}
