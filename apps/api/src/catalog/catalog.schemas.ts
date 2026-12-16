import { z } from 'zod';

export const catalogCategorySchema = z
  .object({ id: z.uuid(), name: z.string(), sortOrder: z.int() })
  .meta({ id: 'CatalogCategory' });

export const catalogProductSchema = z
  .object({
    id: z.uuid(),
    categoryId: z.uuid().nullable(),
    name: z.string(),
    description: z.string().nullable(),
    priceCents: z.int(),
  })
  .meta({ id: 'CatalogProduct' });

export const catalogSchema = z
  .object({
    categories: z.array(catalogCategorySchema),
    products: z.array(catalogProductSchema),
  })
  .meta({ id: 'Catalog' });

export type Catalog = z.infer<typeof catalogSchema>;
