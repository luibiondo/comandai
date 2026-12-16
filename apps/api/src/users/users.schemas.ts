import { z } from 'zod';
import { newPasswordSchema } from '../auth/auth.schemas.js';
import { UserRole } from '../generated/prisma/enums.js';

export const createUserSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.email().max(254),
    password: newPasswordSchema,
    role: z.enum(UserRole),
  })
  .meta({ id: 'CreateUserRequest' });

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    role: z.enum(UserRole).optional().meta({
      description:
        'Mudar o próprio papel é recusado (`SELF_LOCKOUT`), para o restaurante nunca ficar sem ADMIN.',
    }),
    isActive: z.boolean().optional().meta({
      description:
        'Desativar derruba na hora todas as sessões do usuário. Desativar a si mesmo é recusado (`SELF_LOCKOUT`).',
    }),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para alterar',
  })
  .meta({ id: 'UpdateUserRequest' });

export type UpdateUserRequest = z.infer<typeof updateUserRequestSchema>;

export const setPasswordRequestSchema = z
  .object({
    password: newPasswordSchema.meta({
      description:
        'Senha nova do funcionário. Todas as sessões dele são encerradas.',
    }),
  })
  .meta({ id: 'SetPasswordRequest' });

export type SetPasswordRequest = z.infer<typeof setPasswordRequestSchema>;

export const userSchema = z
  .object({
    id: z.uuid(),
    restaurantId: z.uuid(),
    name: z.string(),
    email: z.email(),
    role: z.enum(UserRole),
    isActive: z.boolean(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });

/** Campos devolvidos pela API. Nunca inclui `passwordHash`. */
export const userSelect = {
  id: true,
  restaurantId: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;
