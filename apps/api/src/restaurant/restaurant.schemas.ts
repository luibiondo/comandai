import { z } from 'zod';

export const restaurantSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    serviceFeePercent: z.int().min(0).max(30),
  })
  .meta({ id: 'Restaurant' });
