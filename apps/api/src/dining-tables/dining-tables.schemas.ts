import { z } from 'zod';

export const diningTableStatusSchema = z
  .object({
    id: z.uuid(),
    number: z.int(),
    isActive: z.boolean().meta({
      description: 'Mesa inativa não aceita comandas novas.',
    }),
    openTabCount: z.int(),
    openSince: z.iso.datetime().nullable(),
    openSubtotalCents: z.int(),
  })
  .meta({ id: 'DiningTableStatus' });

export type DiningTableStatus = z.infer<typeof diningTableStatusSchema>;

/** Query params chegam como texto: só "true" e "false" valem. */
const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

// Sem `.meta({ id })`, para o OpenAPI expandir em parâmetros `in: query`.
export const listDiningTablesQuerySchema = z.object({
  includeInactive: booleanString.optional().meta({
    description:
      '`true` inclui as mesas inativas. Só vale para `ADMIN`; para `EMPLOYEE` é ignorado.',
  }),
});

export type ListDiningTablesQuery = z.infer<typeof listDiningTablesQuerySchema>;

const tableNumber = z.int().min(1).max(9999);

export const createDiningTableRequestSchema = z
  .object({ number: tableNumber })
  .meta({ id: 'CreateDiningTableRequest' });

export const updateDiningTableRequestSchema = z
  .object({
    number: tableNumber.optional(),
    isActive: z.boolean().optional().meta({
      description:
        'Desativar uma mesa com comanda aberta é recusado (`DINING_TABLE_HAS_OPEN_TABS`).',
    }),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para alterar',
  })
  .meta({ id: 'UpdateDiningTableRequest' });

export type CreateDiningTableRequest = z.infer<
  typeof createDiningTableRequestSchema
>;
export type UpdateDiningTableRequest = z.infer<
  typeof updateDiningTableRequestSchema
>;
