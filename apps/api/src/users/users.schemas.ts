import { z } from 'zod';
import { UserRole } from '../generated/prisma/enums.js';

export const createUserSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.email().max(254),
    password: z
      .string()
      .min(8, 'a senha precisa ter pelo menos 8 caracteres')
      .max(128),
    role: z.enum(UserRole),
  })
  .meta({ id: 'CreateUserRequest' });

export type CreateUserInput = z.infer<typeof createUserSchema>;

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
