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

  return SwaggerModule.createDocument(app, config);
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
