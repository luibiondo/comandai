import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { idParamSchema } from '../common/schemas.js';
import { UserRole } from '../generated/prisma/enums.js';
import { TabClosingService } from './tab-closing.service.js';
import { TabItemsService } from './tab-items.service.js';
import {
  addTabItemsRequestSchema,
  cancelRequestSchema,
  closeTabRequestSchema,
  listTabsQuerySchema,
  openTabRequestSchema,
  reopenTabRequestSchema,
  tabDetailSchema,
  tabPageSchema,
  updateTabRequestSchema,
  type AddTabItemsRequest,
  type CancelRequest,
  type CloseTabRequest,
  type ListTabsQuery,
  type OpenTabRequest,
  type ReopenTabRequest,
  type UpdateTabRequest,
} from './tabs.schemas.js';
import { TabsService } from './tabs.service.js';

@ApiTags('tabs')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@Controller('tabs')
export class TabsController {
  constructor(
    private readonly tabsService: TabsService,
    private readonly tabItemsService: TabItemsService,
    private readonly tabClosingService: TabClosingService,
  ) {}

  @Post()
  @ApiCreatedResponse({
    standardSchema: tabDetailSchema,
    description:
      'Comanda aberta. Reenvio com o mesmo `id` devolve a comanda existente sem alterar nada.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: '`DINING_TABLE_NOT_FOUND`: mesa inexistente ou inativa',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NUMBER_IN_USE`: já há comanda aberta com o número; `ID_CONFLICT`: o `id` pertence a outro restaurante',
  })
  open(
    @CurrentUser() user: AuthUser,
    @Body({ schema: openTabRequestSchema }) body: OpenTabRequest,
  ) {
    return this.tabsService.open(user, body);
  }

  @Get()
  @ApiOkResponse({
    standardSchema: tabPageSchema,
    description:
      'Padrão (`OPEN`): todas as abertas, por número, `nextCursor` sempre nulo. `CLOSED`/`CANCELED`: histórico, mais recentes primeiro, paginado por `cursor` e filtrável por período de encerramento (`closedFrom` ≤ `closedAt` < `closedTo`).',
  })
  @ApiBadRequestResponse({
    standardSchema: errorResponseSchema,
    description:
      'Filtro inválido; `closedFrom`/`closedTo` com `status` `OPEN` (inclusive o padrão)',
  })
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listTabsQuerySchema }) query: ListTabsQuery,
  ) {
    return this.tabsService.list(user, query);
  }

  @Get(':id')
  @ApiOkResponse({ standardSchema: tabDetailSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_FOUND`',
  })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
  ) {
    return this.tabsService.findOne(user, id);
  }

  @Patch(':id')
  @ApiOkResponse({ standardSchema: tabDetailSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NOT_FOUND`; `DINING_TABLE_NOT_FOUND`: mesa inexistente ou inativa',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NOT_OPEN`: a comanda não está aberta; `TAB_NUMBER_IN_USE`: já há comanda aberta com o número',
  })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateTabRequestSchema }) body: UpdateTabRequest,
  ) {
    return this.tabsService.update(user, id, body);
  }

  @Post(':id/items')
  @ApiCreatedResponse({
    standardSchema: tabDetailSchema,
    description:
      'Pedido lançado (tudo ou nada), com o preço atual do cardápio. Itens com `id` já lançado nesta comanda são ignorados (reenvio); se todos já foram lançados, devolve a comanda mesmo que ela não esteja mais aberta.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_FOUND`',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NOT_OPEN`: a comanda não está aberta; `ID_CONFLICT`: o `id` de um item pertence a outra comanda',
  })
  @ApiUnprocessableEntityResponse({
    standardSchema: errorResponseSchema,
    description:
      '`PRODUCT_UNAVAILABLE`: produto inexistente ou inativo; o corpo traz `productIds` com todos os do pedido, e nada é lançado',
  })
  addItems(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: addTabItemsRequestSchema }) body: AddTabItemsRequest,
  ) {
    return this.tabItemsService.add(user, id, body);
  }

  @Post(':id/items/:itemId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    standardSchema: tabDetailSchema,
    description:
      'Item cancelado. Item já cancelado devolve a comanda sem mudar motivo nem autor, mesmo com a comanda já fechada ou cancelada.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiForbiddenResponse({
    standardSchema: errorResponseSchema,
    description:
      '`CANCEL_WINDOW_EXPIRED`: garçom só cancela até 5 minutos depois do lançamento',
  })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NOT_FOUND`; `ITEM_NOT_FOUND`: o item não é desta comanda',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_OPEN`: a comanda não está aberta',
  })
  cancelItem(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Param('itemId', { schema: idParamSchema }) itemId: string,
    @Body({ schema: cancelRequestSchema }) body: CancelRequest,
  ) {
    return this.tabItemsService.cancel(user, id, itemId, body);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @ApiBody({ required: false })
  @ApiOkResponse({
    standardSchema: tabDetailSchema,
    description:
      'Comanda fechada, com os totais congelados. Comanda já fechada devolve o estado atual sem recalcular.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_FOUND`',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NOT_OPEN`: a comanda foi cancelada; `TAB_EMPTY`: não há item ativo (cancele a comanda em vez de fechar)',
  })
  close(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: closeTabRequestSchema }) body: CloseTabRequest,
  ) {
    return this.tabClosingService.close(user, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    standardSchema: tabDetailSchema,
    description:
      'Comanda cancelada, com totais zerados. Comanda já cancelada devolve o estado atual sem mudar motivo nem autor.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiForbiddenResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_HAS_ITEMS`: garçom só cancela comanda sem itens ativos (o ADMIN sempre pode)',
  })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_FOUND`',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_OPEN`: a comanda já foi fechada',
  })
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: cancelRequestSchema }) body: CancelRequest,
  ) {
    return this.tabClosingService.cancel(user, id, body);
  }

  @Post(':id/reopen')
  @Roles([UserRole.ADMIN])
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    standardSchema: tabDetailSchema,
    description:
      'Comanda reaberta: volta para `OPEN`, sem os totais congelados, com quem reabriu, quando e por quê. Se a mesa da comanda foi desativada, ela volta sem mesa (`diningTable: null`). Comanda já aberta devolve o estado atual sem mudar nada.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiForbiddenResponse({
    standardSchema: errorResponseSchema,
    description: 'Só o administrador reabre comanda',
  })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: '`TAB_NOT_FOUND`',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      '`TAB_NOT_CLOSED`: a comanda foi cancelada (não reabre); `TAB_NUMBER_IN_USE`: outra comanda aberta usa o número',
  })
  reopen(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: reopenTabRequestSchema }) body: ReopenTabRequest,
  ) {
    return this.tabClosingService.reopen(user, id, body);
  }
}
