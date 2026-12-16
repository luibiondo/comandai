/**
 * Trava de segurança: os testes e2e apagam todas as tabelas (`TRUNCATE`), então
 * só rodam num banco cujo nome termina em `_test`. Devolve a própria URL.
 */
export function assertTestDatabaseUrl(url: string): string {
  let dbName: string;
  try {
    dbName = decodeURIComponent(new URL(url).pathname.slice(1));
  } catch {
    throw new Error(
      'TEST_DATABASE_URL inválida: não consegui ler o nome do banco de teste.',
    );
  }
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Recusei rodar os testes e2e no banco "${dbName}": eles apagam todas as tabelas, e o nome do banco de teste precisa terminar em "_test". Ajuste TEST_DATABASE_URL.`,
    );
  }
  return url;
}

/** Banco usado nos testes e2e. Nunca o de desenvolvimento. */
export const TEST_DATABASE_URL = assertTestDatabaseUrl(
  process.env['TEST_DATABASE_URL'] ??
    'postgresql://comandai:comandai@localhost:5432/comandai_test?schema=public',
);
