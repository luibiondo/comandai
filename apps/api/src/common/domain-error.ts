import { HttpException, type HttpStatus } from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import { z } from 'zod';

/** Códigos estáveis de erro de regra de negócio (contrato com o app). */
export const ERROR_CODES = [
  'TAB_NOT_FOUND',
  'ITEM_NOT_FOUND',
  'DINING_TABLE_NOT_FOUND',
  'PRODUCT_UNAVAILABLE',
  'TAB_NUMBER_IN_USE',
  'TAB_NOT_OPEN',
  'TAB_EMPTY',
  'ID_CONFLICT',
  'CANCEL_WINDOW_EXPIRED',
  'TAB_HAS_ITEMS',
  'CATEGORY_NOT_FOUND',
  'PRODUCT_NOT_FOUND',
  'USER_NOT_FOUND',
  'CATEGORY_NAME_IN_USE',
  'DINING_TABLE_NUMBER_IN_USE',
  'DINING_TABLE_HAS_OPEN_TABS',
  'EMAIL_IN_USE',
  'SELF_LOCKOUT',
  'TAB_NOT_CLOSED',
  'INVALID_CURRENT_PASSWORD',
  'INVALID_RANGE',
  'LAST_ADMIN',
  'TOO_MANY_REQUESTS',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** Erro de regra de negócio. Corpo: `{ statusCode, code, message, error, ...details }`. */
export class DomainError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(
      {
        statusCode: status,
        code,
        message,
        error: STATUS_CODES[status] ?? 'Error',
        ...details,
      },
      status,
    );
  }
}

/** Corpo padrão de erro. Na validação (400) `message` é uma lista e não há `code`. */
export const errorResponseSchema = z
  .object({
    statusCode: z.int(),
    code: z.enum(ERROR_CODES).optional(),
    message: z.union([z.string(), z.array(z.string())]),
    error: z.string(),
    /** Só em `PRODUCT_UNAVAILABLE`: os produtos indisponíveis do pedido. */
    productIds: z.array(z.uuid()).optional(),
  })
  .meta({ id: 'ErrorResponse' });
