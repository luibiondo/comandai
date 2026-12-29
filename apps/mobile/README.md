# Comandaí: app mobile (garçom)

App Flutter usado pelos garçons (papel `EMPLOYEE`; `ADMIN` também entra e usa as mesmas telas) para ver o salão, abrir comandas, lançar pedidos, mostrar a pré-conta, cancelar item ou comanda e fechar a conta.

Projeto criado com `flutter create --org br.com.comandai --project-name comandai_mobile --platforms android,ios .`. Android primeiro; o `ios/` existe, mas build e loja iOS ficam para depois.

## Ambiente (D22)

Flutter **3.50.3 stable para Linux, instalado no WSL** em `~/development/flutter`. O Flutter do Windows (`/mnt/c/...`) não roda no WSL, então ponha o do WSL na frente do `PATH`:

```bash
export PATH="$HOME/development/flutter/bin:$PATH"
```

`flutter analyze` e `flutter test` rodam no WSL. Para rodar o app, use um emulador Android no Windows (via `adb`) ou um aparelho físico na mesma rede.

## Scripts (a partir da raiz do repositório)

| Script | O que faz |
|---|---|
| `npm run mobile:gen` | `flutter pub get`, `swagger_parser` e `build_runner` (gera o client e o código de `freezed`/`json_serializable`) |
| `npm run mobile:test` | `flutter test` |
| `npm run mobile:analyze` | `flutter analyze` |
| `npm run openapi:export -w apps/api` | Escreve o contrato da API em `openapi/comandai.json` (sem subir o servidor; exige Node ≥ 22.6) |

## Rodando o app

Suba a API (`npm run db:up`, `npm run db:seed`, `npm run dev:api`) e rode, dentro de `apps/mobile`:

```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3001
```

- Emulador Android: `http://10.0.2.2:3001` (é o padrão, dá para omitir o `--dart-define`).
- Aparelho físico: use o IP do PC na rede, por exemplo `http://192.168.0.10:3001`.
- Login de desenvolvimento (seed): `garcom@comandai.dev` / `comandai123`.

## Quando a API mudar o contrato

```bash
npm run openapi:export -w apps/api   # atualiza openapi/comandai.json
npm run mobile:gen                   # regera o client em lib/api/generated/
```

Commite o JSON e o código gerado. O teste e2e `openapi-snapshot` da API falha se o snapshot estiver desatualizado.

Sobre o contrato (`buildOpenApiDocument`, `apps/api/src/swagger.ts`):

- Remove `additionalProperties: false` dos componentes, então apps instalados toleram campos que a API acrescentar depois.
- Reescreve referências anuláveis como `anyOf: [{$ref}, {enum: [null]}]`, para o Dart gerar `UserRef?` e `DiningTableRef?`.
- Enums saem como `sealed` `XKnown`/`XUnknown` (`unknown_enum_values: preserve`): valor novo da API não derruba o app.
- `lib/api/generated/` nunca é editado à mão.

## Estrutura (`lib/`)

| Pasta | Conteúdo |
|---|---|
| `api/generated/` | client gerado (não editar) |
| `core/` | `dio`, interceptor de auth, `ApiFailure`, mensagens por `code`, ids, dinheiro, polling |
| `auth/` | sessão, `token_store`, login |
| `floor/` | salão (mesas) e cabeçalho do restaurante |
| `tabs/` | comandas abertas, comanda, abrir, editar, cancelar, fechar |
| `ordering/` | cardápio (cache), carrinho e tela de lançar itens |

## Padrões

- **Um repositório fino por recurso** (`lib/*/..._repository.dart`) sobre o `dioProvider`. Todo erro sai como `ApiFailure` (`ApiError`, `NetworkFailure` ou `UnauthenticatedFailure`); o app decide pelo `code`, nunca pelo texto. As mensagens ficam em `lib/core/messages.dart`.
- **Ids por intenção:** `OpenTabRequest.id` e `NewTabItem.id` são UUID v7 gerados uma vez por intenção do usuário e reaproveitados em todo reenvio. Falha ambígua (qualquer uma que não seja rejeição de negócio, `isBusinessRejection` em `lib/core/api_error.dart`) trava o carrinho / o formulário de abrir comanda, para o reenvio ser idêntico byte a byte. A saída é "Descartar pedido".
- `PATCH /tabs/:id` vai pelo `dio` direto, com `TabPatch`/`Change<T>`, porque `null` significa "limpar o campo".
- **Cardápio** em cache de arquivo por restaurante, com `ETag`/`If-None-Match` (304).
- **Atualização:** puxar para atualizar, recarregar ao voltar para a tela e consulta a cada 15 s só enquanto a rota está visível e o app em primeiro plano.
- **Sessão:** refresh token no `flutter_secure_storage`, access token só em memória. Um único refresh atende várias 401 simultâneas; perder a rede não desloga.
- Sheets não fecham enquanto estão salvando.
- Localização pt-BR do Material vem de `GlobalMaterialLocalizations.delegates` (`package:material_ui`).
- Dinheiro em centavos (`int`); formatação só na tela. Totais mostrados vêm da API; o único cálculo local é a prévia do carrinho ("estimado").

## Testar no emulador Android (Windows) sem toolchain no WSL

1. Baixe o APK gerado pelo CI: `gh run download <id> -n comandai-apk-teste` (guardado por 7 dias).
2. Abra um emulador no Windows e instale com o `adb.exe` do SDK do Windows: `adb.exe install -r app-release.apk`.
3. Suba a API no WSL (`npm run dev:api`). Ela escuta em `0.0.0.0` para o emulador alcançá-la por `10.0.2.2`.

Smoke feito em 29/12/2026 no emulador `Medium_Phone_API_36.1` com o APK de release: login, abrir comanda, lançar, perder a resposta e reenviar sem duplicar, cancelar item e comanda, fechar sem taxa, modo avião, sessão restaurada e `ADMIN`.

## Testar em um celular Android (cabo USB)

1. No celular, ligue a **Depuração USB** (Opções do desenvolvedor), conecte o cabo e aceite o aviso.
2. Baixe o APK de celular gerado pelo CI: `gh run download <id> -n comandai-apk-celular` (guardado por 7 dias).
3. Suba a API (`npm run dev:api`) e, com o `adb.exe` do SDK do Windows:

```bash
adb.exe install -r app-release.apk
adb.exe reverse tcp:3001 tcp:3001   # o 127.0.0.1:3001 do celular vira a API do PC
```

Refaça o `reverse` sempre que reconectar o cabo. Os dois APKs têm o mesmo id: instalar um substitui o outro.

## Pendências

- Assinatura de release e `API_BASE_URL` de produção (o APK do CI usa a chave de debug e aponta para a API do PC).
- Fora da fase 3 (D33): fila offline persistente, SSE no app, histórico, telas de admin, impressão, push, dividir conta, pagamentos, iOS na loja.
