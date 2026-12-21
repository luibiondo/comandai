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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import { UserRole } from '../generated/prisma/enums.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { idParamSchema } from '../common/schemas.js';
import {
  createProductRequestSchema,
  listProductsQuerySchema,
  productSchema,
  updateProductRequestSchema,
  type CreateProductRequest,
  type ListProductsQuery,
  type UpdateProductRequest,
} from './products.schemas.js';
import { ProductsService } from './products.service.js';

@ApiTags('products')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@ApiForbiddenResponse({ standardSchema: errorResponseSchema })
@Roles([UserRole.ADMIN])
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(productSchema) })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listProductsQuerySchema }) query: ListProductsQuery,
  ) {
    return this.productsService.list(user.restaurantId, query);
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: productSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({ standardSchema: errorResponseSchema })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createProductRequestSchema }) body: CreateProductRequest,
  ) {
    return this.productsService.create(user.restaurantId, body);
  }

  @Patch(':id')
  @ApiOkResponse({ standardSchema: productSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({ standardSchema: errorResponseSchema })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateProductRequestSchema }) body: UpdateProductRequest,
  ) {
    return this.productsService.update(user.restaurantId, id, body);
  }
}
