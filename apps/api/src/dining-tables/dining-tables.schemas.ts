import { z } from 'zod';

export const diningTableStatusSchema = z
  .object({
    id: z.uuid(),
    number: z.int(),
    openTabCount: z.int(),
    openSince: z.iso.datetime().nullable(),
    openSubtotalCents: z.int(),
  })
  .meta({ id: 'DiningTableStatus' });

export type DiningTableStatus = z.infer<typeof diningTableStatusSchema>;
