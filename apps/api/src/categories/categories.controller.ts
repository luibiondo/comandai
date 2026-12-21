import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { idParamSchema } from '../common/schemas.js';
import {
  categorySchema,
  createCategoryRequestSchema,
  updateCategoryRequestSchema,
  type CreateCategoryRequest,
  type UpdateCategoryRequest,
} from './categories.schemas.js';
import { CategoriesService } from './categories.service.js';
import { z } from 'zod';

@ApiTags('categories')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@ApiForbiddenResponse({ standardSchema: errorResponseSchema })
@Roles([UserRole.ADMIN])
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(categorySchema) })
  list(@CurrentUser() user: AuthUser) {
    return this.categoriesService.list(user.restaurantId);
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: categorySchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiConflictResponse({ standardSchema: errorResponseSchema })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createCategoryRequestSchema })
    body: CreateCategoryRequest,
  ) {
    return this.categoriesService.create(user.restaurantId, body);
  }

  @Patch(':id')
  @ApiOkResponse({ standardSchema: categorySchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({ standardSchema: errorResponseSchema })
  @ApiConflictResponse({ standardSchema: errorResponseSchema })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateCategoryRequestSchema })
    body: UpdateCategoryRequest,
  ) {
    return this.categoriesService.update(user.restaurantId, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Categoria apagada; os produtos dela ficam sem categoria.',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({ standardSchema: errorResponseSchema })
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
  ) {
    return this.categoriesService.remove(user.restaurantId, id);
  }
}
