import { z } from 'zod';
import { UserRole } from '../generated/prisma/enums.js';

export const loginSchema = z
  .object({
    email: z.email().max(254),
    password: z.string().min(1).max(128),
  })
  .meta({ id: 'LoginRequest' });

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenRequestSchema = z
  .object({
    refreshToken: z.string().min(1).max(512),
  })
  .meta({ id: 'RefreshTokenRequest' });

export type RefreshTokenRequest = z.infer<typeof refreshTokenRequestSchema>;

export const authUserSchema = z
  .object({
    id: z.uuid(),
    restaurantId: z.uuid(),
    name: z.string(),
    email: z.email(),
    role: z.enum(UserRole),
  })
  .meta({ id: 'AuthUser' });

export const tokenResponseSchema = z
  .object({
    accessToken: z.string(),
    /** Opaco. Use em POST /auth/refresh quando o access token expirar; cada uso devolve um novo. */
    refreshToken: z.string(),
    tokenType: z.literal('Bearer'),
    /** Validade do access token, em segundos. */
    expiresIn: z.number().int(),
  })
  .meta({ id: 'TokenResponse' });

export type TokenResponse = z.infer<typeof tokenResponseSchema>;

export const loginResponseSchema = tokenResponseSchema
  .extend({ user: authUserSchema })
  .meta({ id: 'LoginResponse' });

export type LoginResponse = z.infer<typeof loginResponseSchema>;
