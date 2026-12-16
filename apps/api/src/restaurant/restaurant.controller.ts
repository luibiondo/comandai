import { Body, Controller, Get, Patch } from '@nestjs/common';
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
  restaurantSchema,
  updateRestaurantRequestSchema,
  type UpdateRestaurantRequest,
} from './restaurant.schemas.js';
import { RestaurantService } from './restaurant.service.js';

@ApiTags('restaurant')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@Controller('restaurant')
export class RestaurantController {
  constructor(private readonly restaurantService: RestaurantService) {}

  @Get()
  @ApiOkResponse({ standardSchema: restaurantSchema })
  findOne(@CurrentUser() user: AuthUser) {
    return this.restaurantService.findOne(user.restaurantId);
  }

  @Patch()
  @Roles([UserRole.ADMIN])
  @ApiOkResponse({ standardSchema: restaurantSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiForbiddenResponse({ standardSchema: errorResponseSchema })
  update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateRestaurantRequestSchema })
    body: UpdateRestaurantRequest,
  ) {
    return this.restaurantService.update(user, body);
  }
}
