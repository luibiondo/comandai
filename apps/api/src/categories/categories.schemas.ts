import { z } from 'zod';

export const categorySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    sortOrder: z.int(),
    productCount: z.int().meta({
      description: 'Quantidade de produtos ativos da categoria.',
    }),
  })
  .meta({ id: 'Category' });

export const createCategoryRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    sortOrder: z.int().min(0).max(9999).optional().meta({
      description: 'Posição no cardápio. Padrão: depois da última categoria.',
    }),
  })
  .meta({ id: 'CreateCategoryRequest' });

export const updateCategoryRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    sortOrder: z.int().min(0).max(9999).optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para alterar',
  })
  .meta({ id: 'UpdateCategoryRequest' });

export type CreateCategoryRequest = z.infer<typeof createCategoryRequestSchema>;
export type UpdateCategoryRequest = z.infer<typeof updateCategoryRequestSchema>;
