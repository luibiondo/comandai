import type { Request } from 'express';
import type { AuthUser } from './auth-user.js';

/** Requisição depois do `JwtAuthGuard`: traz o usuário e a expiração do token. */
export type AuthenticatedRequest = Request & {
  user?: AuthUser;
  /** `exp` do access token (segundos desde a época). */
  accessTokenExp?: number;
};
