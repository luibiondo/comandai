import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { restaurantSchema } from './restaurant.schemas.js';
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
}
