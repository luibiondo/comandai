import { z } from 'zod';

export const productSchema = z
  .object({
    id: z.uuid(),
    categoryId: z.uuid().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    priceCents: z.int().meta({ description: 'Preço em centavos.' }),
    isActive: z.boolean().meta({
      description: 'Produto inativo não aparece no cardápio do app.',
    }),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Product' });

export type Product = z.infer<typeof productSchema>;

/** Query params chegam como texto: só "true" e "false" valem. */
const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

// Sem `.meta({ id })`, para o OpenAPI expandir em parâmetros `in: query`.
export const listProductsQuerySchema = z.object({
  categoryId: z.uuid().optional(),
  active: booleanString.optional().meta({
    description:
      'Ausente: todos os produtos. `true`/`false`: filtra por ativo.',
  }),
  q: z.string().trim().min(1).max(80).optional().meta({
    description: 'Nome contém o texto, sem diferenciar maiúsculas.',
  }),
});

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;

const priceCents = z.int().min(0).max(10_000_000);

export const createProductRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().min(1).max(500).optional(),
    priceCents,
    categoryId: z.uuid().optional(),
  })
  .meta({ id: 'CreateProductRequest' });

export const updateProductRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().min(1).max(500).nullable().optional().meta({
      description: '`null` apaga a descrição.',
    }),
    priceCents: priceCents.optional().meta({
      description: 'Não altera o preço dos itens já lançados.',
    }),
    categoryId: z.uuid().nullable().optional().meta({
      description: '`null` tira o produto da categoria.',
    }),
    isActive: z.boolean().optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para alterar',
  })
  .meta({ id: 'UpdateProductRequest' });

export type CreateProductRequest = z.infer<typeof createProductRequestSchema>;
export type UpdateProductRequest = z.infer<typeof updateProductRequestSchema>;
