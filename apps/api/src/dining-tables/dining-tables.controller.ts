import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { diningTableStatusSchema } from './dining-tables.schemas.js';
import { DiningTablesService } from './dining-tables.service.js';

@ApiTags('dining-tables')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@Controller('dining-tables')
export class DiningTablesController {
  constructor(private readonly diningTablesService: DiningTablesService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(diningTableStatusSchema) })
  list(@CurrentUser() user: AuthUser) {
    return this.diningTablesService.listStatus(user.restaurantId);
  }
}
