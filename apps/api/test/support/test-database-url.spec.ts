import { describe, expect, it } from 'vitest';
import { assertTestDatabaseUrl } from './test-database-url.js';

describe('assertTestDatabaseUrl', () => {
  it('aceita banco cujo nome termina em _test', () => {
    const url =
      'postgresql://comandai:comandai@localhost:5432/comandai_test?schema=public';
    expect(assertTestDatabaseUrl(url)).toBe(url);
  });

  it('recusa o banco de desenvolvimento e nomes que só contêm _test', () => {
    for (const url of [
      'postgresql://comandai:comandai@localhost:5432/comandai?schema=public',
      'postgresql://comandai:comandai@localhost:5432/comandai_test_copy',
      'postgresql://comandai:comandai@localhost:5432/',
    ]) {
      expect(() => assertTestDatabaseUrl(url), url).toThrow(
        /terminar em "_test"/,
      );
    }
  });

  it('recusa URL inválida', () => {
    expect(() => assertTestDatabaseUrl('não é url')).toThrow(
      /TEST_DATABASE_URL/,
    );
  });
});
