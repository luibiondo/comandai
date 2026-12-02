import { z } from 'zod';

export const idParamSchema = z.uuid();

export const userRefSchema = z
  .object({ id: z.uuid(), name: z.string() })
  .meta({ id: 'UserRef' });

export const diningTableRefSchema = z
  .object({ id: z.uuid(), number: z.int() })
  .meta({ id: 'DiningTableRef' });
