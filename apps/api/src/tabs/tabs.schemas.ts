import { z } from 'zod';

export const tabTotalsSchema = z
  .object({
    subtotalCents: z.int(),
    serviceFeeCents: z.int(),
    totalCents: z.int(),
  })
  .meta({ id: 'TabTotals' });
