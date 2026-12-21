import { Prisma } from '../generated/prisma/client.js';

/**
 * Nome da constraint/índice único violado (erro P2002), ou `null` se o erro for outro.
 *
 * Com o driver adapter (`@prisma/adapter-pg`) o Prisma não preenche `meta.target`:
 * o nome vem em `meta.driverAdapterError.cause.constraint.index`
 * (ex.: `tabs_pkey`, `tabs_restaurant_id_number_open_key`).
 */
export function uniqueViolationConstraint(error: unknown): string | null {
  return violatedConstraint(error, 'P2002');
}

/**
 * Nome da FK violada (erro P2003), ou `null` se o erro for outro. Mesmo formato
 * de `meta` do P2002 (ex.: `products_category_id_fkey`).
 */
export function foreignKeyViolationConstraint(error: unknown): string | null {
  return violatedConstraint(error, 'P2003');
}

function violatedConstraint(error: unknown, code: string): string | null {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== code
  ) {
    return null;
  }
  const meta = error.meta as
    | {
        driverAdapterError?: { cause?: { constraint?: { index?: unknown } } };
      }
    | undefined;
  const index = meta?.driverAdapterError?.cause?.constraint?.index;
  return typeof index === 'string' ? index : null;
}
