import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { idParamSchema } from '../common/schemas.js';
import {
  openTabRequestSchema,
  tabDetailSchema,
  type OpenTabRequest,
} from './tabs.schemas.js';
import { TabsService } from './tabs.service.js';

@ApiTags('tabs')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@Controller('tabs')
export class TabsController {
  constructor(private readonly tabsService: TabsService) {}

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
}
