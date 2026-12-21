import {
  Body,
  Controller,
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
import { z } from 'zod';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { errorResponseSchema } from '../common/domain-error.js';
import { idParamSchema } from '../common/schemas.js';
import { UserRole } from '../generated/prisma/enums.js';
import {
  createUserSchema,
  setPasswordRequestSchema,
  updateUserRequestSchema,
  userSchema,
  type CreateUserInput,
  type SetPasswordRequest,
  type UpdateUserRequest,
} from './users.schemas.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
@ApiForbiddenResponse({
  standardSchema: errorResponseSchema,
  description: 'Só ADMIN',
})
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
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description: 'E-mail já cadastrado (`EMAIL_IN_USE`)',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createUserSchema }) body: CreateUserInput,
  ) {
    return this.usersService.create(user.restaurantId, body);
  }

  @Patch(':id')
  @ApiOkResponse({ standardSchema: userSchema })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: 'Usuário não existe no restaurante (`USER_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      'Mudar o próprio papel ou se desativar (`SELF_LOCKOUT`), ou rebaixar/desativar o último ADMIN ativo do restaurante (`LAST_ADMIN`, só numa corrida entre dois ADMINs)',
  })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateUserRequestSchema }) body: UpdateUserRequest,
  ) {
    return this.usersService.update(user, id, body);
  }

  @Post(':id/password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'Senha trocada; todas as sessões do usuário foram encerradas',
  })
  @ApiBadRequestResponse({ standardSchema: errorResponseSchema })
  @ApiNotFoundResponse({
    standardSchema: errorResponseSchema,
    description: 'Usuário não existe no restaurante (`USER_NOT_FOUND`)',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description:
      'O próprio usuário (`SELF_LOCKOUT`): use PATCH /auth/me/password',
  })
  setPassword(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: setPasswordRequestSchema }) body: SetPasswordRequest,
  ): Promise<void> {
    return this.usersService.setPassword(user, id, body.password);
  }
}
