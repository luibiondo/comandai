/**
 * Escapa `\`, `%` e `_` para o valor ser comparado literalmente num `LIKE`/`ILIKE`
 * (o Prisma monta `contains`/`startsWith` com `ILIKE` sem escapar nada). O
 * Postgres usa `\` como caractere de escape padrão.
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
