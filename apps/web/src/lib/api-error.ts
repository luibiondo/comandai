/** Resposta de erro da API. Decida sempre pelo `code`, nunca pelo texto. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    readonly productIds: string[] = [],
  ) {
    super(`API ${status}${code ? ` (${code})` : ""}`);
    this.name = "ApiError";
  }
}

/** A requisição não teve resposta: não dá para saber se a API a processou. */
export class NetworkError extends Error {
  constructor() {
    super("Sem resposta da API");
    this.name = "NetworkError";
  }
}

export function toApiError(status: number, body: unknown): ApiError {
  const data = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  return new ApiError(
    status,
    typeof data.code === "string" ? data.code : null,
    Array.isArray(data.productIds) ? data.productIds.filter((id) => typeof id === "string") : [],
  );
}

export function hasCode(error: unknown, ...codes: string[]): boolean {
  return error instanceof ApiError && error.code !== null && codes.includes(error.code);
}

/**
 * A API recusou de vez, então nada foi gravado. Qualquer outra falha é ambígua:
 * o reenvio precisa repetir os mesmos ids.
 */
export function isBusinessRejection(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    ![401, 408, 429].includes(error.status)
  );
}
