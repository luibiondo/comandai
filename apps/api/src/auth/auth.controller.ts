import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { errorResponseSchema } from '../common/domain-error.js';
import type { AuthUser } from './auth-user.js';
import {
  authUserSchema,
  changeOwnPasswordRequestSchema,
  loginResponseSchema,
  loginSchema,
  refreshTokenRequestSchema,
  signupRequestSchema,
  tokenResponseSchema,
  type ChangeOwnPasswordRequest,
  type LoginInput,
  type RefreshTokenRequest,
  type SignupRequest,
} from './auth.schemas.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { Public } from './decorators/public.decorator.js';
import { ApiThrottlerGuard } from './guards/throttler.guard.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @UseGuards(ApiThrottlerGuard)
  @SkipThrottle({ signup: true })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ standardSchema: loginResponseSchema })
  @ApiUnauthorizedResponse({
    standardSchema: errorResponseSchema,
    description: 'E-mail ou senha inválidos',
  })
  @ApiTooManyRequestsResponse({
    standardSchema: errorResponseSchema,
    description:
      'Muitas tentativas para este e-mail (`TOO_MANY_REQUESTS`); aguarde 1 minuto',
  })
  login(@Body({ schema: loginSchema }) body: LoginInput) {
    return this.authService.login(body.email, body.password);
  }

  @Public()
  @UseGuards(ApiThrottlerGuard)
  @SkipThrottle({ login: true })
  @Post('signup')
  @ApiCreatedResponse({
    standardSchema: loginResponseSchema,
    description:
      'Restaurante e ADMIN criados; já devolve os tokens (como o login).',
  })
  @ApiBadRequestResponse({
    standardSchema: errorResponseSchema,
    description: 'Corpo inválido (ex.: senha com menos de 8 caracteres)',
  })
  @ApiConflictResponse({
    standardSchema: errorResponseSchema,
    description: 'E-mail já cadastrado (`EMAIL_IN_USE`)',
  })
  @ApiTooManyRequestsResponse({
    standardSchema: errorResponseSchema,
    description:
      'Mais de 3 cadastros na última hora neste IP (`TOO_MANY_REQUESTS`)',
  })
  signup(@Body({ schema: signupRequestSchema }) body: SignupRequest) {
    return this.authService.signup(body);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    standardSchema: tokenResponseSchema,
    description: 'Par novo de tokens. O refresh token enviado deixa de valer.',
  })
  @ApiUnauthorizedResponse({
    standardSchema: errorResponseSchema,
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
  @ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  @Patch('me/password')
  // Mesmo limite do login (5 por minuto), mas contado por usuário: impede adivinhar
  // a senha atual com um access token roubado. Roda depois do JwtAuthGuard global,
  // então request.user já está preenchido.
  @UseGuards(ApiThrottlerGuard)
  @SkipThrottle({ signup: true })
  @Throttle({
    login: {
      // req.user vem do JwtAuthGuard; se faltar, cai no IP para nunca lançar aqui.
      getTracker: (req) =>
        `me-password:${(req.user as AuthUser | undefined)?.id ?? req.ip}`,
    },
  })
  @ApiBearerAuth()
  @ApiOkResponse({
    standardSchema: tokenResponseSchema,
    description:
      'Senha trocada. Todas as sessões anteriores (inclusive a deste aparelho) foram encerradas; use o par novo.',
  })
  @ApiBadRequestResponse({
    standardSchema: errorResponseSchema,
    description:
      'Senha atual errada (`INVALID_CURRENT_PASSWORD`) ou corpo inválido',
  })
  @ApiUnauthorizedResponse({ standardSchema: errorResponseSchema })
  @ApiTooManyRequestsResponse({
    standardSchema: errorResponseSchema,
    description:
      'Muitas tentativas para este usuário (`TOO_MANY_REQUESTS`); aguarde 1 minuto',
  })
  changeOwnPassword(
    @CurrentUser() user: AuthUser,
    @Body({ schema: changeOwnPasswordRequestSchema })
    body: ChangeOwnPasswordRequest,
  ) {
    return this.authService.changeOwnPassword(
      user.id,
      body.currentPassword,
      body.newPassword,
    );
  }
}
