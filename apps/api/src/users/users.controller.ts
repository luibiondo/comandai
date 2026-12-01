import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';
import {
  createUserSchema,
  userSchema,
  type CreateUserInput,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse({ description: 'Só ADMIN' })
@Roles([UserRole.ADMIN])
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOkResponse({ standardSchema: z.array(userSchema) })
  findAll(@CurrentUser() user: AuthUser) {
    return this.usersService.findAll(user.restaurantId);
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: userSchema })
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createUserSchema }) body: CreateUserInput,
  ) {
    return this.usersService.create(user.restaurantId, body);
  }
}
