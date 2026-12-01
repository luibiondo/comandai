import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthUser } from './auth-user.js';
import {
  authUserSchema,
  loginResponseSchema,
  loginSchema,
  refreshTokenRequestSchema,
  tokenResponseSchema,
  type LoginInput,
  type RefreshTokenRequest,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ standardSchema: loginResponseSchema })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha inválidos' })
  @ApiTooManyRequestsResponse({
    description: 'Muitas tentativas para este e-mail; aguarde 1 minuto',
  })
  login(@Body({ schema: loginSchema }) body: LoginInput) {
    return this.authService.login(body.email, body.password);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    standardSchema: tokenResponseSchema,
    description: 'Par novo de tokens. O refresh token enviado deixa de valer.',
  })
  @ApiUnauthorizedResponse({
    description:
      'Refresh token inválido, expirado, revogado ou reutilizado (neste caso a sessão inteira é revogada)',
  })
  refresh(
    @Body({ schema: refreshTokenRequestSchema }) body: RefreshTokenRequest,
  ) {
    return this.authService.refresh(body.refreshToken);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'Sessão encerrada (também responde 204 para token desconhecido)',
  })
  logout(
    @Body({ schema: refreshTokenRequestSchema }) body: RefreshTokenRequest,
  ): Promise<void> {
    return this.authService.logout(body.refreshToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ standardSchema: authUserSchema })
  @ApiUnauthorizedResponse()
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
