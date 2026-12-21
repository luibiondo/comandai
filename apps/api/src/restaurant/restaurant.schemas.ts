import { z } from 'zod';

export const restaurantSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    serviceFeePercent: z.int().min(0).max(30),
    timezone: z.string().meta({
      description: 'Fuso IANA do restaurante, ex.: "America/Sao_Paulo".',
    }),
    dayCutoffHour: z.int().min(0).max(11).meta({
      description:
        'Hora de corte do dia nos relatórios (0 a 11): o que fecha antes dela conta no dia anterior.',
    }),
  })
  .meta({ id: 'Restaurant' });

/**
 * Só nomes IANA (`Região/Cidade`, `Etc/GMT+3`) e `UTC`. O `Intl` também aceita
 * offsets fixos ("+01:00", "-03:00") e abreviações ("EST"), que não seguem o
 * horário de verão do lugar: esses são recusados.
 */
function isValidTimezone(value: string): boolean {
  if (!value.includes('/') && value.toUpperCase() !== 'UTC') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const updateRestaurantRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    serviceFeePercent: z.int().min(0).max(30).optional(),
    timezone: z
      .string()
      .refine(isValidTimezone, 'Fuso horário inválido')
      .optional()
      .meta({ description: 'Fuso IANA, ex.: "America/Sao_Paulo".' }),
    dayCutoffHour: z.int().min(0).max(11).optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para alterar',
  })
  .meta({ id: 'UpdateRestaurantRequest' });

export type UpdateRestaurantRequest = z.infer<
  typeof updateRestaurantRequestSchema
>;
