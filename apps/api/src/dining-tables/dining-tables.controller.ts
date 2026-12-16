import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { idParamSchema } from '../common/schemas.js';
import { UserRole } from '../generated/prisma/enums.js';
import {
  createDiningTableRequestSchema,
  diningTableStatusSchema,
  listDiningTablesQuerySchema,
  updateDiningTableRequestSchema,
  type CreateDiningTableRequest,
  type ListDiningTablesQuery,
  type UpdateDiningTableRequest,
} from './dining-tables.schemas.js';
import { DiningTablesService } from './dining-tables.service.js';

@ApiTags('dining-tables')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@Controller('dining-tables')
export class DiningTablesController {
  constructor(private readonly diningTablesService: DiningTablesService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(diningTableStatusSchema) })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listDiningTablesQuerySchema })
    query: ListDiningTablesQuery,
  ) {
    const includeInactive =
      user.role === UserRole.ADMIN && query.includeInactive === true;
    return this.diningTablesService.listStatus(
      user.restaurantId,
      includeInactive,
    );
  }

  @Post()
  @Roles([UserRole.ADMIN])
  @ApiCreatedResponse({ standardSchema: diningTableStatusSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiForbiddenResponse({ standardSchema: errorResponseSchema })
  @ApiConflictResponse({ standardSchema: errorResponseSchema })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createDiningTableRequestSchema })
    body: CreateDiningTableRequest,
  ) {
    return this.diningTablesService.create(user.restaurantId, body);
  }

  @Patch(':id')
  @Roles([UserRole.ADMIN])
  @ApiOkResponse({ standardSchema: diningTableStatusSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiForbiddenResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({ standardSchema: errorResponseSchema })
  @ApiConflictResponse({ standardSchema: errorResponseSchema })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateDiningTableRequestSchema })
    body: UpdateDiningTableRequest,
  ) {
    return this.diningTablesService.update(user.restaurantId, id, body);
  }
}
