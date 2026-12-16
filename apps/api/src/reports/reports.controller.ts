import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import {
  salesReportQuerySchema,
  salesReportSchema,
  type SalesReportQuery,
} from './reports.schemas.js';
import { ReportsService } from './reports.service.js';

@ApiTags('reports')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@ApiForbiddenResponse({ standardSchema: errorResponseSchema })
@Roles([UserRole.ADMIN])
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('sales')
  @ApiOkResponse({
    standardSchema: salesReportSchema,
    description:
      'Só comandas `CLOSED`, pelo dia operacional do fechamento: data de `closedAt` no fuso do restaurante, menos um dia se a hora local for menor que `dayCutoffHour`. Totais das comandas vêm dos valores congelados no fechamento.',
  })
  @ApiBadRequestResponse({
    standardSchema: errorResponseSchema,
    description:
      '`INVALID_RANGE`: `to` antes de `from` ou período maior que 366 dias. Data ausente ou fora do formato `YYYY-MM-DD`: erro de validação, sem `code`.',
  })
  sales(
    @CurrentUser() user: AuthUser,
    @Query({ schema: salesReportQuerySchema }) query: SalesReportQuery,
  ) {
    return this.reportsService.sales(user, query);
  }
}
