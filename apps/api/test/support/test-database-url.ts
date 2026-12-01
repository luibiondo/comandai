/** Banco usado nos testes e2e. Nunca o de desenvolvimento. */
export const TEST_DATABASE_URL =
  process.env['TEST_DATABASE_URL'] ??
  'postgresql://comandai:comandai@localhost:5432/comandai_test?schema=public';
