import { NestFactory } from '@nestjs/core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AppModule } from '../dist/app.module.js';
import { APP_OPTIONS, configureApp } from '../dist/configure-app.js';
import { buildOpenApiDocument } from '../dist/swagger.js';

// Importa o app compilado (dist/): o tsx/esbuild não emite decorator metadata e a injeção de dependência do Nest quebraria.
// Por isso roda com o Node direto (type stripping) e o script npm faz `nest build` antes.
// Escreve o contrato OpenAPI em apps/mobile/openapi/comandai.json, sem subir o servidor.
const OUTPUT = resolve(
  import.meta.dirname,
  '../../mobile/openapi/comandai.json',
);

try {
  const app = await NestFactory.create(AppModule, {
    ...APP_OPTIONS,
    logger: false,
    abortOnError: false,
  });
  try {
    configureApp(app);
    const document = buildOpenApiDocument(app);
    mkdirSync(dirname(OUTPUT), { recursive: true });
    writeFileSync(OUTPUT, `${JSON.stringify(document, null, 2)}\n`);
    console.log(`Contrato escrito em ${OUTPUT}`);
  } finally {
    await app.close();
  }
} catch (error) {
  console.error('Falha ao exportar o contrato OpenAPI:', error);
  process.exitCode = 1;
}
