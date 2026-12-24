import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';

/**
 * Monta o documento OpenAPI do app. Usado pelo Swagger (`setupSwagger`) e pelo
 * script `openapi:export`, que gera o snapshot do contrato para o app mobile.
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Comandaí API')
    .setDescription('API do Comandaí: comandas e produtos para restaurantes.')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  openAdditiveProperties(document.components?.schemas);
  nullableRefsAsAnyOf(document.components?.schemas);
  return document;
}

/**
 * O Zod 4 fecha os objetos (`additionalProperties: false`), e o gerador Dart
 * transforma isso em "recusar chave desconhecida". App instalado não se
 * atualiza junto com a API, então um campo novo na resposta não pode quebrar
 * a leitura. Só o contrato publicado muda: a validação de entrada (pipes Zod)
 * segue estrita.
 */
function openAdditiveProperties(node: unknown): void {
  if (Array.isArray(node)) {
    node.forEach(openAdditiveProperties);
  } else if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (record.additionalProperties === false)
      delete record.additionalProperties;
    Object.values(record).forEach(openAdditiveProperties);
  }
}

/**
 * Swagger UI em /docs e contrato OpenAPI em /docs/json (base para gerar os clients TS e Dart).
 * As rotas do Swagger não passam pelos guards, por isso ficam desligadas em produção.
 */
export function setupSwagger(app: INestApplication): void {
  SwaggerModule.setup('docs', app, () => buildOpenApiDocument(app), {
    jsonDocumentUrl: 'docs/json',
  });
}

/**
 * Referência anulável do Zod (`{ nullable: true, allOf: [{ $ref }] }`): o
 * swagger_parser ignora `nullable` sem `type` e gerava o campo obrigatório e
 * não nulo (quebrando a leitura de `closedBy: null`). A forma
 * `{ anyOf: [{ $ref }, { enum: [null] }] }` gera `UserRef?` com o tipo
 * compartilhado. Não pôr `nullable: true` no ramo nulo: isso volta a gerar uma
 * classe inline por campo. Continua OpenAPI 3.0 válido.
 */
function nullableRefsAsAnyOf(node: unknown): void {
  if (Array.isArray(node)) {
    node.forEach(nullableRefsAsAnyOf);
  } else if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>;
    if (
      record.nullable === true &&
      Array.isArray(record.allOf) &&
      record.allOf.length === 1 &&
      !record.type
    ) {
      const [ref] = record.allOf as unknown[];
      delete record.nullable;
      delete record.allOf;
      record.anyOf = [ref, { enum: [null] }];
    }
    Object.values(record).forEach(nullableRefsAsAnyOf);
  }
}
