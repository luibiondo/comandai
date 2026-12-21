import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../authenticated-request.js';

/**
 * Expiração do access token da requisição (segundos desde a época), lida do JWT
 * já verificado pelo `JwtAuthGuard`. `undefined` se o token não trouxer `exp`.
 */
export const AccessTokenExp = createParamDecorator(
  (_data: unknown, context: ExecutionContext): number | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().accessTokenExp,
);
