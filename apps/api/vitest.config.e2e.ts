import { defineConfig } from 'vitest/config';

import { TEST_DATABASE_URL } from './test/support/test-database-url.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Roda os arquivos um a um: os testes com banco real compartilham o `comandai_test`.
    fileParallelism: false,
    globalSetup: ['./test/support/global-setup.ts'],
    // Os testes com banco usam o Postgres de teste (`npm run db:up`); os de auth usam Prisma em memória.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-caracteres',
    },
  },
});
