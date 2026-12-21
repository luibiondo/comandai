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
  ['/tabs/{id}/reopen', 'post'],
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
  'ReopenTabRequest',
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

  it('GET /products documenta os filtros como parâmetros de query opcionais', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any[] = doc.paths['/products'].get.parameters;
    expect(params.map((p) => p.name).sort()).toEqual([
      'active',
      'categoryId',
      'q',
    ]);
    for (const param of params) {
      expect(param.in, param.name).toBe('query');
      expect(param.required ?? false, param.name).toBe(false);
    }
  });

  it('GET /tabs documenta os filtros como parâmetros de query opcionais', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any[] = doc.paths['/tabs'].get.parameters;
    const byName = Object.fromEntries(params.map((p) => [p.name, p]));
    expect(Object.keys(byName).sort()).toEqual([
      'closedFrom',
      'closedTo',
      'cursor',
      'diningTableId',
      'limit',
      'number',
      'status',
    ]);
    for (const param of params) {
      expect(param.in, param.name).toBe('query');
      expect(param.required ?? false, param.name).toBe(false);
    }
    expect(byName.status.schema).toMatchObject({
      enum: ['OPEN', 'CLOSED', 'CANCELED'],
      default: 'OPEN',
    });
    expect(byName.diningTableId.schema).toMatchObject({
      type: 'string',
      format: 'uuid',
    });
    expect(byName.number.schema).toMatchObject({
      type: 'integer',
      minimum: 1,
    });
    expect(byName.limit.schema).toMatchObject({
      type: 'integer',
      minimum: 1,
      maximum: 100,
      default: 50,
    });
    expect(byName.cursor.schema).toMatchObject({
      type: 'string',
      format: 'uuid',
    });
    for (const name of ['closedFrom', 'closedTo']) {
      expect(byName[name].schema, name).toMatchObject({
        type: 'string',
        format: 'date-time',
      });
    }
  });

  it('POST /tabs/{id}/reopen documenta 200 e os erros', () => {
    const responses = doc.paths['/tabs/{id}/reopen'].post.responses;
    expect(JSON.stringify(responses['200'])).toContain(
      '#/components/schemas/TabDetail',
    );
    for (const status of ['400', '401', '403', '404', '409']) {
      expect(JSON.stringify(responses[status]), status).toContain(
        '#/components/schemas/ErrorResponse',
      );
    }
    expect(responses['409'].description).toContain('TAB_NOT_CLOSED');
  });

  it('GET /reports/sales documenta from/to obrigatórios, 200 e os erros', () => {
    const operation = doc.paths['/reports/sales'].get;
    expect(operation.security).toEqual([{ bearer: [] }]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any[] = operation.parameters;
    expect(params.map((p) => p.name as string).toSorted()).toEqual([
      'from',
      'to',
    ]);
    for (const param of params) {
      expect(param.in, param.name).toBe('query');
      expect(param.required, param.name).toBe(true);
      expect(param.schema, param.name).toMatchObject({
        type: 'string',
        format: 'date',
      });
    }
    expect(JSON.stringify(operation.responses['200'])).toContain(
      '#/components/schemas/SalesReport',
    );
    for (const status of ['400', '401', '403']) {
      expect(JSON.stringify(operation.responses[status]), status).toContain(
        '#/components/schemas/ErrorResponse',
      );
    }
    expect(operation.responses['400'].description).toContain('INVALID_RANGE');
    expect(Object.keys(doc.components.schemas)).toEqual(
      expect.arrayContaining([
        'SalesReport',
        'SalesReportTotals',
        'SalesReportDay',
        'SalesReportProduct',
        'SalesReportEmployee',
      ]),
    );
  });

  it('GET /catalog documenta o 304 e o cabeçalho ETag', () => {
    const operation = doc.paths['/catalog'].get;
    expect(operation.responses['200'].headers?.ETag).toBeDefined();
    expect(operation.responses['304']).toBeDefined();
    expect(
      operation.parameters?.some(
        (p: { name: string; in: string }) =>
          p.name === 'If-None-Match' && p.in === 'header',
      ),
    ).toBe(true);
  });

  it('GET /events documenta o stream SSE com TabEvent e o 401', () => {
    const operation = doc.paths['/events'].get;
    expect(operation.security).toEqual([{ bearer: [] }]);
    expect(
      operation.responses['200'].content['text/event-stream'].schema,
    ).toEqual({ $ref: '#/components/schemas/TabEvent' });
    expect(
      operation.responses['401'].content['application/json'].schema,
    ).toEqual({ $ref: '#/components/schemas/ErrorResponse' });
    expect(doc.components.schemas.TabEvent.properties.type.enum).toEqual([
      'tab.opened',
      'tab.updated',
      'tab.items_added',
      'tab.item_canceled',
      'tab.closed',
      'tab.canceled',
      'tab.reopened',
    ]);
    expect(doc.components.schemas.TabEvent.required).toEqual([
      'type',
      'tabId',
      'at',
    ]);
  });
});
