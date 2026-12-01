import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Swagger UI em /docs e contrato OpenAPI em /docs/json (base para gerar os clients TS e Dart).
 * As rotas do Swagger não passam pelos guards, por isso ficam desligadas em produção.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Comandaí API')
    .setDescription('API do Comandaí: comandas e produtos para restaurantes.')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, config),
    {
      jsonDocumentUrl: 'docs/json',
    },
  );
}
