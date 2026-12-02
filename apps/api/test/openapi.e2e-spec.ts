import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './support/app.js';

// Contrato da fase 1 (rotas do app do garçom): base para gerar o client Dart.
const routes: [string, string][] = [
  ['/restaurant', 'get'],
  ['/catalog', 'get'],
  ['/dining-tables', 'get'],
  ['/tabs', 'get'],
  ['/tabs', 'post'],
  ['/tabs/{id}', 'get'],
  ['/tabs/{id}', 'patch'],
  ['/tabs/{id}/items', 'post'],
  ['/tabs/{id}/items/{itemId}/cancel', 'post'],
  ['/tabs/{id}/close', 'post'],
  ['/tabs/{id}/cancel', 'post'],
];

const schemaNames = [
  'UserRef',
  'DiningTableRef',
  'TabTotals',
  'Restaurant',
  'CatalogCategory',
  'CatalogProduct',
  'Catalog',
  'DiningTableStatus',
  'OpenTabRequest',
  'UpdateTabRequest',
  'NewTabItem',
  'AddTabItemsRequest',
  'CancelRequest',
  'CloseTabRequest',
  'TabItem',
  'TabSummary',
  'TabDetail',
  'TabPage',
  'ErrorResponse',
];

describe('Contrato OpenAPI (fase 1)', () => {
  let app: INestApplication;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let doc: any;

  beforeAll(async () => {
    app = await createTestApp();
    doc = (await request(app.getHttpServer()).get('/docs/json').expect(200))
      .body;
  });

  afterAll(async () => {
    await app.close();
  });

  it('toda rota da fase 1 está no contrato com bearer', () => {
    for (const [path, method] of routes) {
      const operation = doc.paths[path]?.[method];
      expect(operation, `${method.toUpperCase()} ${path}`).toBeDefined();
      expect(operation.security, `${method} ${path} security`).toEqual([
        { bearer: [] },
      ]);
    }
  });

  it('os DTOs viram componentes nomeados', () => {
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining(schemaNames),
    );
  });

  it('erros de negócio de POST /tabs/{id}/items estão documentados', () => {
    const responses = doc.paths['/tabs/{id}/items'].post.responses;
    for (const status of ['404', '409', '422']) {
      expect(JSON.stringify(responses[status]), status).toContain(
        '#/components/schemas/ErrorResponse',
      );
    }
  });

  it('campos não óbvios têm descrição em português', () => {
    const schemas = doc.components.schemas;
    expect(schemas.OpenTabRequest.properties.id.description).toBeTruthy();
    expect(schemas.OpenTabRequest.properties.number.description).toBeTruthy();
    expect(schemas.NewTabItem.properties.id.description).toBeTruthy();
    expect(
      schemas.CloseTabRequest.properties.includeServiceFee.description,
    ).toBeTruthy();
  });
});
