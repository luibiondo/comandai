import { Controller, Get, HttpStatus } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { catalogSchema } from './catalog.schemas.js';
import { CatalogService } from './catalog.service.js';

@ApiTags('catalog')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  @ApiHeader({
    name: 'If-None-Match',
    required: false,
    description:
      'ETag da última resposta; se o cardápio não mudou, a resposta é 304 sem corpo',
  })
  @ApiOkResponse({
    standardSchema: catalogSchema,
    headers: {
      ETag: {
        description:
          'Versão do cardápio; reenvie em `If-None-Match` para receber 304 se nada mudou',
        schema: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.NOT_MODIFIED,
    description:
      'Cardápio igual ao da ETag enviada em `If-None-Match`; sem corpo, use a cópia local',
  })
  get(@CurrentUser() user: AuthUser) {
    return this.catalogService.get(user.restaurantId);
  }
}
