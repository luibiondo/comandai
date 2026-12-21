# Comandaí: app mobile (garçom)

App Flutter usado pelos garçons (papel `EMPLOYEE`) para abrir comandas e lançar pedidos.

O projeto Flutter **já foi gerado** (`flutter create --org br.com.comandai --project-name comandai_mobile --platforms android,ios .`). Android primeiro; o `ios/` existe, mas build e loja iOS ficam para depois.

## Ambiente

Use o Flutter **instalado no WSL** (`~/development/flutter`). O Flutter do Windows (`/mnt/c/...`) não roda no WSL, então ponha o do WSL na frente do `PATH`:

```bash
export PATH="$HOME/development/flutter/bin:$PATH"
```

## Scripts (a partir da raiz do repositório)

| Script | O que faz |
|---|---|
| `npm run mobile:analyze` | `flutter analyze` |
| `npm run mobile:test` | `flutter test` |
| `npm run mobile:gen` | `flutter pub get` e geração de código (`build_runner`, a partir da task do client gerado) |
| `npm run openapi:export -w apps/api` | Atualiza o snapshot do contrato em `openapi/comandai.json` |

O teste e2e `openapi-snapshot` da API falha se o snapshot estiver desatualizado: rode o `openapi:export` e commite o JSON.

## Notas

- Fica **fora** dos workspaces npm. Dependências são gerenciadas pelo `pub` (`flutter pub add`), nunca pelo `npm`.
- O client HTTP é gerado a partir do contrato OpenAPI da API (`apps/api`), via snapshot versionado em `openapi/comandai.json`. Código gerado (`lib/api/generated/`) não se edita à mão.
- URL da API por `--dart-define=API_BASE_URL=...` (padrão `http://10.0.2.2:3001`, emulador Android apontando para o host).
- A arquitetura deve permitir fila local de pedidos com sincronização posterior (Wi-Fi de restaurante é instável).
