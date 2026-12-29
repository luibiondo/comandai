import type { INestApplication } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildOpenApiDocument } from '../src/swagger.js';
import { createTestApp } from './support/app.js';

// apps/api/test -> apps/mobile/openapi/comandai.json
const SNAPSHOT_PATH = resolve(
  import.meta.dirname,
  '../../mobile/openapi/comandai.json',
);

describe('Snapshot do contrato para o app mobile', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('o snapshot do app está em dia com o contrato', () => {
    const current: unknown = JSON.parse(
      JSON.stringify(buildOpenApiDocument(app)),
    );
    const snapshot: unknown = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8'));
    expect(
      snapshot,
      'Snapshot desatualizado: rode `npm run openapi:export -w apps/api` e commite apps/mobile/openapi/comandai.json',
    ).toEqual(current);
  });
});
