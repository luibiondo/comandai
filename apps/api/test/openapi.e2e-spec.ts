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

// Contrato da fase 2 (rotas do portal admin).
const adminRoutes: [string, string][] = [
  ['/restaurant', 'patch'],
  ['/categories', 'get'],
  ['/categories', 'post'],
  ['/categories/{id}', 'patch'],
  ['/categories/{id}', 'delete'],
  ['/products', 'get'],
  ['/products', 'post'],
  ['/products/{id}', 'patch'],
  ['/dining-tables', 'post'],
  ['/dining-tables/{id}', 'patch'],
  ['/users/{id}', 'patch'],
  ['/users/{id}/password', 'post'],
  ['/tabs/{id}/reopen', 'post'],
  ['/reports/sales', 'get'],
];

const sharedRoutes: [string, string][] = [
  ['/auth/me/password', 'patch'],
  ['/events', 'get'],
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
  'UpdateRestaurantRequest',
  'Category',
  'CreateCategoryRequest',
  'UpdateCategoryRequest',
  'Product',
  'CreateProductRequest',
  'UpdateProductRequest',
  'CreateDiningTableRequest',
  'UpdateDiningTableRequest',
  'User',
  'UpdateUserRequest',
  'SetPasswordRequest',
  'ChangeOwnPasswordRequest',
  'TokenResponse',
  'SignupRequest',
  'LoginResponse',
  'SalesReport',
  'TabEvent',
];

describe('Contrato OpenAPI (fases 1 e 2)', () => {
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

  it('componentes aceitam campos novos (sem additionalProperties: false)', () => {
    const closed: string[] = [];
    const walk = (node: unknown, path: string): void => {
      if (Array.isArray(node)) {
        node.forEach((v, i) => walk(v, `${path}[${i}]`));
      } else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
          if (k === 'additionalProperties' && v === false) closed.push(path);
          walk(v, `${path}.${k}`);
        }
      }
    };
    walk(doc.components.schemas, 'components.schemas');
    expect(closed).toEqual([]);
  });

  it('referências anuláveis são anyOf [$ref, enum null] (geram o tipo compartilhado anulável)', () => {
    const s = doc.components.schemas;
    const props: [string, string, string][] = [
      ['TabDetail', 'diningTable', 'DiningTableRef'],
      ['TabDetail', 'closedBy', 'UserRef'],
      ['TabDetail', 'reopenedBy', 'UserRef'],
      ['TabItem', 'canceledBy', 'UserRef'],
      ['TabSummary', 'diningTable', 'DiningTableRef'],
    ];
    for (const [schema, prop, ref] of props) {
      expect(s[schema].properties[prop], `${schema}.${prop}`).toEqual({
        anyOf: [{ $ref: `#/components/schemas/${ref}` }, { enum: [null] }],
      });
    }
    const bad: string[] = [];
    const walk = (n: unknown, path: string): void => {
      if (Array.isArray(n)) n.forEach((v, i) => walk(v, `${path}[${i}]`));
      else if (n && typeof n === 'object') {
        const r = n as Record<string, unknown>;
        if (r.nullable === true && (r.allOf || r.anyOf)) bad.push(path);
        for (const [k, v] of Object.entries(r)) walk(v, `${path}.${k}`);
      }
    };
    walk(s, 'components.schemas');
    expect(bad).toEqual([]);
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

  it('toda rota da fase 2 está no contrato com bearer', () => {
    for (const [path, method] of [...adminRoutes, ...sharedRoutes]) {
      const operation = doc.paths[path]?.[method];
      expect(operation, `${method.toUpperCase()} ${path}`).toBeDefined();
      expect(operation.security, `${method} ${path} security`).toEqual([
        { bearer: [] },
      ]);
    }
  });

  it('as rotas ADMIN documentam o 403 com ErrorResponse', () => {
    for (const [path, method] of adminRoutes) {
      expect(
        JSON.stringify(doc.paths[path][method].responses['403']),
        `${method.toUpperCase()} ${path}`,
      ).toContain('#/components/schemas/ErrorResponse');
    }
  });

  it('POST /auth/signup é público e documenta 201 e 409', () => {
    const operation = doc.paths['/auth/signup'].post;
    expect(operation.security ?? []).toEqual([]);
    expect(JSON.stringify(operation.responses['201'])).toContain(
      '#/components/schemas/LoginResponse',
    );
    expect(JSON.stringify(operation.responses['409'])).toContain(
      '#/components/schemas/ErrorResponse',
    );
  });

  it('GET /dining-tables documenta includeInactive e isActive', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const params: any[] = doc.paths['/dining-tables'].get.parameters;
    const param = params.find((p) => p.name === 'includeInactive');
    expect(param?.in).toBe('query');
    expect(param?.required ?? false).toBe(false);
    expect(
      doc.components.schemas.DiningTableStatus.properties.isActive,
    ).toBeDefined();
  });

  it('Restaurant e TabDetail ganham os campos da fase 2', () => {
    const schemas = doc.components.schemas;
    expect(Object.keys(schemas.Restaurant.properties)).toEqual(
      expect.arrayContaining(['timezone', 'dayCutoffHour']),
    );
    expect(Object.keys(schemas.TabDetail.properties)).toEqual(
      expect.arrayContaining(['reopenedAt', 'reopenedBy', 'reopenReason']),
    );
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
    expect(params.map((p) => p.name as string).toSorted()).toEqual([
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
    expect(Object.keys(byName).toSorted()).toEqual([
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

  it('todo 401 das rotas com bearer documenta ErrorResponse', () => {
    const methods = ['get', 'post', 'put', 'patch', 'delete'];
    // Rotas com bearer fora das listas acima (contrato de usuários e sessão).
    const otherBearerRoutes: [string, string][] = [
      ['/users', 'get'],
      ['/users', 'post'],
      ['/auth/me', 'get'],
    ];
    // Conjunto esperado: se uma operação sumir do documento, o teste falha.
    const expected = new Set(
      [...routes, ...adminRoutes, ...sharedRoutes, ...otherBearerRoutes].map(
        ([path, method]) => `${method.toUpperCase()} ${path}`,
      ),
    );
    const found = new Set<string>();
    for (const [path, item] of Object.entries<Record<string, any>>(doc.paths)) {
      for (const method of methods) {
        const operation = item[method];
        if (!operation?.security?.some((entry: object) => 'bearer' in entry)) {
          continue;
        }
        const response = operation.responses['401'];
        expect(response, `${method.toUpperCase()} ${path}`).toBeDefined();
        // /events declara o conteúdo JSON explícito (por causa do @ApiProduces).
        const schema = response.content?.['application/json']?.schema;
        expect(schema, `${method.toUpperCase()} ${path}`).toEqual({
          $ref: '#/components/schemas/ErrorResponse',
        });
        found.add(`${method.toUpperCase()} ${path}`);
      }
    }
    expect([...found].sort()).toEqual([...expected].sort());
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

  it('429 das rotas com limite e LAST_ADMIN documentados com ErrorResponse', () => {
    for (const [path, method] of [
      ['/auth/login', 'post'],
      ['/auth/signup', 'post'],
      ['/auth/me/password', 'patch'],
    ] as const) {
      const response = doc.paths[path][method].responses['429'];
      expect(JSON.stringify(response), path).toContain(
        '#/components/schemas/ErrorResponse',
      );
      expect(response.description, path).toContain('TOO_MANY_REQUESTS');
    }
    expect(doc.components.schemas.ErrorResponse.properties.code.enum).toEqual(
      expect.arrayContaining(['LAST_ADMIN', 'TOO_MANY_REQUESTS']),
    );
    expect(
      doc.paths['/users/{id}'].patch.responses['409'].description,
    ).toContain('LAST_ADMIN');
  });
});
