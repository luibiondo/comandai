import type { UserRole } from '../generated/prisma/enums.js';

/** Usuário autenticado, disponível em `request.user` e via `@CurrentUser()`. */
export interface AuthUser {
  id: string;
  restaurantId: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface JwtPayload {
  sub: string;
}

/** Campos carregados do banco a cada requisição autenticada. */
export const authUserSelect = {
  id: true,
  restaurantId: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
} as const;

export function toAuthUser(user: AuthUser): AuthUser {
  const { id, restaurantId, name, email, role } = user;
  return { id, restaurantId, name, email, role };
}
