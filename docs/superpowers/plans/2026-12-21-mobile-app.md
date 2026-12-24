# App do garçom (Flutter): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Primeira versão do app do garçom (`EMPLOYEE`) em `apps/mobile`. O garçom entra, vê o salão e as comandas abertas, abre comanda, lança pedidos, mostra a pré-conta, cancela item ou comanda e fecha a conta. Tudo sobre a API das fases 1 e 2.

**Architecture:** Flutter com Riverpod. O client HTTP é **gerado** do contrato OpenAPI da API (snapshot versionado em `apps/mobile/openapi/comandai.json`), sobre `dio`. Cada recurso tem um repositório fino que esconde o client gerado e traduz erros pelo `code`. Telas com `go_router`. Ids de comanda e item gerados no app (UUID v7), então reenviar depois de falha de rede nunca duplica (D6 da fase 1).

**Tech Stack:** Flutter stable (Dart 3), `flutter_riverpod`, `go_router`, `dio`, `swagger_parser` + `build_runner` (client gerado, com `freezed`/`json_serializable`), `flutter_secure_storage`, `uuid` (v7), `intl` (pt-BR), `mocktail`, `http_mock_adapter`.

**Spec:** Parte A deste documento + `CLAUDE.md` (princípios de arquitetura e seção 8) + contrato da API (`docs/superpowers/plans/2026-12-01-api-app-routes.md`, Parte A, e `2026-12-16-api-admin-routes.md`, Parte A).

## Global Constraints

- Branch `feat/mobile-app` a partir da `main` (depois do merge do PR #5); PR para a `main` ao final. Commits em inglês, padrão convencional (`feat(mobile): ...`).
- `apps/mobile` fica **fora** dos workspaces npm: dependências com `flutter pub add`, nunca `npm`. Na raiz, só scripts npm que chamam o Flutter.
- Projeto criado com `flutter create --org br.com.comandai --project-name comandai_mobile --platforms android,ios .` dentro de `apps/mobile`.
- Textos da interface em pt-BR. Dinheiro sempre em centavos (`int`) no código; formatação só na tela, com `NumberFormat.currency(locale: 'pt_BR', symbol: 'R\$')`.
- Datas da API são ISO 8601 UTC; mostrar no fuso do aparelho.
- O app decide erros **pelo `code`** do `ErrorResponse`, nunca pelo texto (`message`).
- Ids enviados à API (`OpenTabRequest.id`, `NewTabItem.id`) são UUID v7 gerados **uma vez** por intenção do usuário e reaproveitados em todo reenvio.
- Totais mostrados vêm da API (`TabTotals`). O único cálculo local é a prévia do carrinho, rotulada "estimado".
- Nunca gravar senha. Refresh token só no `flutter_secure_storage`; access token só em memória.
- URL da API por `--dart-define=API_BASE_URL=...`, padrão `http://10.0.2.2:3001` (emulador Android apontando para o host).
- Código gerado (`lib/api/generated/`) não é editado à mão.
- `flutter analyze` sem avisos e `flutter test` verde em toda task.

## Review Focus

1. **Rede caindo no meio do envio:** o garçom toca "Enviar pedido", a resposta se perde e ele toca de novo. Esperado: os mesmos ids vão de novo e a comanda não fica com itens duplicados. Teste na Task 6.
2. **Token expirando em uso:** depois de 15 min, várias requisições em paralelo recebem 401. Esperado: um único refresh, e todas as requisições repetidas com o token novo. Se o refresh falhar (usuário desativado, senha trocada), volta para o login com aviso. Teste na Task 3.
3. **Comanda mudou em outro aparelho:** o caixa fechou ou cancelou a comanda enquanto o garçom a via. Esperado: a ação seguinte mostra "Esta comanda não está mais aberta" (`TAB_NOT_OPEN`) e a tela recarrega, sem erro genérico. Teste na Task 7.
4. **Relógio do aparelho errado:** com o relógio adiantado ou atrasado, o botão "Cancelar item" (janela de 5 min, D2) pode aparecer errado. Esperado: o app usa a janela só para esconder o botão. Se o botão aparecer depois da janela, a API responde `CANCEL_WINDOW_EXPIRED` e o app explica que só o caixa cancela agora. Teste na Task 7.
5. **Produto desativado com o carrinho montado:** esperado 422 `PRODUCT_UNAVAILABLE` com `productIds`. Os itens indisponíveis ficam marcados, o cardápio é recarregado e o resto do carrinho é preservado para reenviar. Teste na Task 6.

---

# Parte A: decisões

## A.1 Decisões para validar

| # | Decisão | Recomendação | Alternativa |
|---|---|---|---|
| D22 | Ambiente de desenvolvimento | Instalar o **Flutter stable para Linux dentro do WSL** (o Flutter atual em `C:\develop\flutter` é do Windows, e os scripts dele não rodam no WSL). `flutter analyze/test` rodam no WSL; o app roda num emulador Android no Windows, via `adb` (porta 5555) ou em aparelho físico pela rede. | Desenvolver o mobile só pelo Windows (PowerShell), fora do fluxo dos agentes |
| D23 | Plataformas | **Android primeiro** (é o aparelho comum de garçom). O projeto já nasce com `ios/`, mas build e loja iOS ficam para depois. | Android e iOS juntos |
| D24 | Estado | **Riverpod** (`flutter_riverpod`, providers escritos à mão, sem `riverpod_generator`) | Bloc/Cubit |
| D25 | Client HTTP | **Gerado** com `swagger_parser` (Dart puro, sem Java) a partir de um snapshot `apps/mobile/openapi/comandai.json`. O snapshot vem de um script novo da API (`npm run openapi:export -w apps/api`, escreve o JSON sem subir servidor), e um teste da API falha se o snapshot estiver desatualizado. Código gerado versionado no git. | `openapi-generator` (dart-dio, exige Java); ou client escrito à mão |
| D26 | Sessão | Refresh token no `flutter_secure_storage`, access token em memória. Interceptor do `dio` faz **um único** refresh para várias 401 simultâneas e repete as requisições. Ao abrir o app, tenta `POST /auth/refresh`; se falhar, vai para o login. | Guardar os dois tokens no storage |
| D27 | Offline | Nesta fase: **online com reenvio seguro**. Os ids ficam presos à intenção (carrinho, abertura), e "Tentar de novo" reenvia o mesmo lote. A fila persistente (sqlite) fica para a próxima fase, e a arquitetura já permite isso (repositórios + ids do app). | Fila persistente com sincronização já nesta fase |
| D28 | Atualização das telas | **Puxar para atualizar**, recarregar ao voltar para a tela e consultar a cada **15 s** a lista do salão e das comandas enquanto ela estiver visível. SSE (`/events`) fica para o portal web por enquanto. | Ouvir `/events` no app (exige reconectar, ciclo de vida do app e bateria) |
| D29 | Escopo de telas | Login · Salão (mesas com ocupação) · Comandas abertas · Abrir comanda (número opcional, mesa, nome) · Comanda (itens, pré-conta, trocar mesa/nome) · Lançar itens (cardápio por categoria, busca, carrinho com quantidade e observação) · Cancelar item / comanda (motivo) · Fechar (taxa de serviço liga/desliga) · Sair. | Incluir histórico de comandas fechadas |
| D30 | Cardápio | Cache em arquivo + `ETag`/`If-None-Match` (304). O app abre com o cardápio salvo e atualiza em segundo plano. | Sempre baixar |
| D31 | Papel `ADMIN` no app | Admin pode entrar e usar tudo que o garçom usa (a API já permite), sem telas de gestão. Cancelar item fora da janela de 5 min aparece só para `ADMIN`. | Bloquear admin no app |
| D32 | Testes | Unitários (repositórios, interceptor, formatação) e de widget, com HTTP falso (`http_mock_adapter`) ou repositórios falsos (`mocktail`). Sem teste automático contra a API real nesta fase; smoke manual no emulador com o seed. | `integration_test` contra a API real no CI |
| D33 | Fora da fase 3 | Fila offline persistente, SSE no app, histórico, telas de admin, impressão, push, dividir conta, pagamentos, iOS na loja. | — |

## A.2 Mapa telas → rotas da API

| Tela | Rotas |
|---|---|
| Login / sessão | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Início (cabeçalho) | `GET /restaurant` |
| Salão | `GET /dining-tables` |
| Comandas abertas | `GET /tabs` (padrão `OPEN`), filtro `diningTableId` ao tocar numa mesa |
| Abrir comanda | `POST /tabs` |
| Comanda | `GET /tabs/:id`, `PATCH /tabs/:id` |
| Lançar itens | `GET /catalog` (ETag), `POST /tabs/:id/items` |
| Cancelar item / comanda | `POST /tabs/:id/items/:itemId/cancel`, `POST /tabs/:id/cancel` |
| Fechar | `POST /tabs/:id/close` |

## A.3 Mensagens por `code`

| code | Mensagem na tela | Ação |
|---|---|---|
| `TAB_NOT_OPEN` | "Esta comanda não está mais aberta." | Recarregar a comanda |
| `TAB_NUMBER_IN_USE` | "Já existe uma comanda aberta com esse número." | Focar o campo número |
| `DINING_TABLE_NOT_FOUND` | "Mesa não encontrada ou desativada." | Recarregar o salão |
| `PRODUCT_UNAVAILABLE` | "Alguns produtos não estão mais disponíveis." | Marcar `productIds` no carrinho; recarregar o cardápio |
| `TAB_EMPTY` | "A comanda não tem itens. Cancele em vez de fechar." | — |
| `CANCEL_WINDOW_EXPIRED` | "Passaram 5 minutos: só o caixa pode cancelar este item." | — |
| `TAB_HAS_ITEMS` | "Cancele os itens antes ou peça ao caixa." | — |
| `TAB_NOT_FOUND`, `ITEM_NOT_FOUND` | "Não encontrado. A lista foi atualizada." | Voltar e recarregar |
| `TOO_MANY_REQUESTS` | "Muitas tentativas. Aguarde um minuto." | — |
| sem resposta (timeout, sem rede) | "Sem conexão. Tente de novo." | Botão "Tentar de novo" com os mesmos ids |
| outro / 500 | "Algo deu errado. Tente de novo." | — |

---

# Parte B: tarefas

## Estrutura de arquivos

```
apps/api/
  scripts/export-openapi.ts          # escreve o JSON do Swagger sem subir o servidor (Task 1)
  test/openapi-snapshot.e2e-spec.ts  # falha se apps/mobile/openapi/comandai.json estiver velho
apps/mobile/
  openapi/comandai.json              # snapshot do contrato (gerado)
  swagger_parser.yaml
  lib/
    main.dart, app.dart              # ProviderScope, MaterialApp.router, tema, locale pt-BR
    config.dart                      # apiBaseUrl (dart-define)
    api/generated/                   # client gerado (não editar)
    core/
      api_error.dart                 # ApiError, ApiErrorCode, parse do ErrorResponse
      dio_provider.dart              # Dio + interceptors
      auth_interceptor.dart          # Bearer + refresh único
      money.dart, ids.dart           # formatCents, newId() (UUID v7)
      messages.dart                  # mensagem por ApiErrorCode (A.3)
    auth/       session.dart, token_store.dart, auth_repository.dart, login_screen.dart
    floor/      dining_tables_repository.dart, floor_screen.dart
    tabs/       tabs_repository.dart, open_tabs_screen.dart, open_tab_sheet.dart, tab_screen.dart,
                cancel_reason_dialog.dart, close_tab_sheet.dart
    ordering/   catalog_repository.dart, cart.dart, order_screen.dart
    router.dart
  test/  (espelha lib/)
```

---

### Task 1: Ambiente, projeto Flutter e snapshot do contrato

**Files:**
- Create: `apps/api/scripts/export-openapi.ts`, `apps/api/test/openapi-snapshot.e2e-spec.ts`, `apps/mobile/**` (via `flutter create`), `apps/mobile/analysis_options.yaml`, `apps/mobile/openapi/comandai.json`
- Modify: `apps/api/package.json` (script `openapi:export`), `package.json` raiz (scripts `mobile:test`, `mobile:analyze`, `mobile:gen`), `apps/mobile/README.md`, `.gitignore`

**Interfaces:**
- Produces: `npm run openapi:export -w apps/api` → escreve `apps/mobile/openapi/comandai.json` (JSON formatado com 2 espaços e `\n` no fim); `npm run mobile:test` = `cd apps/mobile && flutter test`; `npm run mobile:analyze` = `flutter analyze`.

- [ ] **Step 1:** Verificar o Flutter Linux no WSL (`flutter --version` sai sem `$'\r'`, com o `flutter` resolvendo fora de `/mnt/c`). Se não houver, **parar e reportar BLOCKED** com as instruções de instalação (D22). Não instalar SDK por conta própria.
- [ ] **Step 2: Write the failing test** `openapi-snapshot.e2e-spec.ts`: `it('o snapshot do app está em dia com o contrato')` monta o documento como o `setupSwagger` faz e compara com `JSON.parse(readFileSync('../mobile/openapi/comandai.json'))` via `toEqual`. A mensagem de falha manda rodar `npm run openapi:export -w apps/api`.
- [ ] **Step 3:** Rodar e ver FAIL (arquivo não existe).
- [ ] **Step 4:** Implementar `export-openapi.ts`: cria o app com `NestFactory.create(AppModule, { logger: false })`, faz `configureApp` + `SwaggerModule.createDocument` com a mesma config de `src/swagger.ts` (extrair uma função `buildOpenApiDocument(app)` de lá, usada pelos dois), grava o arquivo e fecha o app. Precisa do `.env` só para validar o env; não conecta ao banco além do que o `PrismaService` já faz.
- [ ] **Step 5:** `cd apps/mobile && flutter create --org br.com.comandai --project-name comandai_mobile --platforms android,ios .` (preserva o README). `analysis_options.yaml` com `flutter_lints` e `strict-casts`, `strict-raw-types`. Substituir o contador por um `MaterialApp` vazio "Comandaí" e um widget test que encontra esse texto.
- [ ] **Step 6:** Rodar o export, ver o e2e PASS, e rodar `flutter analyze` (sem issues) + `flutter test` (PASS).
- [ ] **Step 7:** Commit `chore(mobile): scaffold Flutter app and export OpenAPI snapshot`.

### Task 2: Client gerado e núcleo (erros, dinheiro, ids)

**Files:**
- Create: `swagger_parser.yaml`, `lib/api/generated/**`, `lib/config.dart`, `lib/core/{api_error,money,ids,messages,dio_provider}.dart`, testes em `test/core/`

**Interfaces:**
- Produces:
  - `enum ApiErrorCode { tabNotFound, itemNotFound, diningTableNotFound, productUnavailable, tabNumberInUse, tabNotOpen, tabEmpty, idConflict, cancelWindowExpired, tabHasItems, tooManyRequests, unknown }`
  - `sealed class ApiFailure`: `ApiError(int status, ApiErrorCode code, String message, List<String> productIds)` | `NetworkFailure()` | `UnauthenticatedFailure()`
  - `ApiFailure toApiFailure(Object error)` (aceita `DioException`)
  - `String formatCents(int cents)`
  - `String newId()` (UUID v7)
  - `String messageFor(ApiFailure f)` (tabela A.3)
  - `final dioProvider = Provider<Dio>(...)`
  - `final apiBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:3001')`

- [ ] **Step 1: Write the failing tests**:
  - `formatCents(123456) == 'R\$ 1.234,56'` (comparar ignorando espaço não separável), `formatCents(0) == 'R\$ 0,00'`;
  - `newId()` casa `^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, e dois ids seguidos são diferentes;
  - `toApiFailure`:
    - um 409 com `{statusCode:409, code:'TAB_NOT_OPEN', message:'x', error:'Conflict'}` vira `ApiError(409, tabNotOpen, ...)`;
    - um 422 com `productIds` mantém a lista;
    - um 400 com `message` em lista vira `unknown` com as mensagens unidas;
    - `code` desconhecido vira `unknown`;
    - `connectionTimeout`/`connectionError` vira `NetworkFailure`;
  - `messageFor` devolve o texto da A.3 para cada código.
- [ ] **Step 2:** Rodar `flutter test test/core` e ver FAIL.
- [ ] **Step 3:** Configurar `swagger_parser` (input `openapi/comandai.json`, output `lib/api/generated`, `json_serializer: freezed`), rodar `dart run swagger_parser` + `dart run build_runner build -d`, e adicionar o script raiz `mobile:gen` com esses dois comandos. Implementar o núcleo (o `dioProvider` com `baseUrl`, timeouts de 10 s e o interceptor de auth ainda vazio).
- [ ] **Step 4:** `flutter test` PASS, `flutter analyze` limpo (excluir `lib/api/generated/**` do analyzer).
- [ ] **Step 5:** Commit `feat(mobile): add generated API client and core helpers`.

### Task 3: Sessão e login

**Files:**
- Create: `lib/auth/{token_store,auth_repository,session,login_screen}.dart`, `lib/core/auth_interceptor.dart`, `lib/router.dart`, `lib/app.dart` (substitui o vazio), testes em `test/auth/` e `test/core/auth_interceptor_test.dart`

**Interfaces:**
- Consumes: `dioProvider`, `toApiFailure`, client gerado (`/auth/*`).
- Produces:
  - `abstract class TokenStore { Future<String?> readRefresh(); Future<void> writeRefresh(String?); }`, com `SecureTokenStore` e um fake em memória nos testes
  - `class AuthRepository { Future<Me> login(String email, String password); Future<bool> restore(); Future<void> logout(); }`
  - `final sessionProvider = NotifierProvider<SessionNotifier, SessionState>` com `SessionState = Unknown | SignedOut(String? notice) | SignedIn(Me me)`
  - `AuthInterceptor(Dio dio, SessionNotifier session)`
  - rotas `/login`, `/` (salão), `/tabs`, `/tabs/:id`, `/tabs/:id/order`, com redirect por sessão

- [ ] **Step 1: Write the failing tests**:
  - **Interceptor, refresh único:** três requisições recebem 401 ao mesmo tempo (`http_mock_adapter`). Esperado: um só `POST /auth/refresh`, e as três são repetidas com o novo Bearer e terminam 200.
  - **Interceptor, refresh falhou:** o refresh responde 401. Esperado: a sessão vira `SignedOut('Sua sessão terminou. Entre de novo.')` e o refresh token é apagado.
  - **Interceptor, rotas de auth:** 401 em `/auth/login` não dispara refresh.
  - **Restaurar sessão:** `restore()` com refresh salvo chama `/auth/refresh` e depois `/auth/me`, e fica `SignedIn`. Sem refresh salvo, fica `SignedOut(null)` sem chamar a rede.
  - **Tela de login:**
    - credencial errada (401) mostra "E-mail ou senha incorretos.";
    - `TOO_MANY_REQUESTS` mostra a mensagem da A.3;
    - o botão fica desabilitado enquanto envia;
    - sucesso navega para `/`.
  - **Sair:** chama `/auth/logout`, apaga o token e volta ao login mesmo se a rede falhar.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar. O refresh único usa um `Completer` compartilhado enquanto há um refresh em voo. O interceptor marca a requisição repetida (`extra['retried']=true`) para não entrar em laço.
- [ ] **Step 4:** PASS + analyze limpo.
- [ ] **Step 5:** Commit `feat(mobile): sign in and keep the session fresh`.

### Task 4: Salão e comandas abertas

**Files:**
- Create: `lib/floor/{dining_tables_repository,floor_screen}.dart`, `lib/tabs/{tabs_repository,open_tabs_screen}.dart`, `lib/core/polling.dart`, testes

**Interfaces:**
- Produces:
  - `TabsRepository`: `listOpen({String? diningTableId})`, `get(String id)`, `open(OpenTabInput, {required String id})`, `update(String id, UpdateTabInput)`, `addItems(String id, List<NewItemInput>)`, `cancelItem(String id, String itemId, String reason)`, `close(String id, {required bool includeServiceFee})`, `cancel(String id, String reason)`. Cada um devolve o modelo gerado (`TabDetail`/`TabSummary`) ou lança `ApiFailure`.
  - `DiningTablesRepository.list()`
  - `restaurantProvider` (`GET /restaurant`)
  - `usePolling(WidgetRef ref, ProviderBase p, Duration every)`: invalida a cada 15 s só enquanto a rota está visível e o app em primeiro plano (`AppLifecycleState.resumed`)

- [ ] **Step 1: Write the failing tests**:
  - **Salão:** lista as mesas por número, com "Livre" ou "N comandas · R$ X · desde HH:mm".
  - **Tocar numa mesa:** abre as comandas abertas filtradas por ela.
  - **Comandas abertas:** lista por número, com mesa, cliente, itens ativos e total.
  - **Lista vazia:** "Nenhuma comanda aberta".
  - **Atualizar:** puxar para atualizar chama a API de novo.
  - **Polling:** a cada 15 s, só enquanto a rota está visível. Usar `fakeAsync`. Para com o app em segundo plano e para ao sair da rota.
  - **Erro de rede:** mostra a mensagem com "Tentar de novo".
- [ ] **Step 2:** FAIL. **Step 3:** Implementar (`AsyncNotifier`s, `RefreshIndicator`, abas inferiores Salão/Comandas). **Step 4:** PASS. **Step 5:** Commit `feat(mobile): show the floor and open tabs`.

### Task 5: Abrir comanda e tela da comanda

**Files:**
- Create: `lib/tabs/{open_tab_sheet,tab_screen}.dart`, testes

**Interfaces:**
- Consumes: `TabsRepository.open/get/update`, `newId()`, `messageFor`.
- Produces: `OpenTabIntent` (guarda o `id` gerado ao abrir o formulário; reenvios usam o mesmo).

- [ ] **Step 1: Write the failing tests**:
  - **Abrir:** abrir sem número envia `id` v7 sem `number` e navega para `/tabs/:id` com o número que voltou.
  - **Reenvio:** depois de `NetworkFailure`, "Tentar de novo" manda **o mesmo `id`**.
  - **Número em uso:** `TAB_NUMBER_IN_USE` mostra a mensagem e foca o campo número.
  - **Mesa:** escolher no seletor (mesas ativas); "Sem mesa" é permitido.
  - **Tela da comanda:**
    - itens em ordem de lançamento;
    - cancelados riscados, com o motivo;
    - pré-conta com subtotal, "Taxa de serviço (10%)" e total, tudo vindo de `totals` e `GET /restaurant`.
  - **Trocar mesa ou nome:** faz `PATCH`, e a tela atualiza com a resposta.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit `feat(mobile): open tabs and show the bill`.

### Task 6: Lançar itens

**Files:**
- Create: `lib/ordering/{catalog_repository,cart,order_screen}.dart`, testes

**Interfaces:**
- Produces:
  - `CatalogRepository.load()`: `Stream<Catalog>`. Emite o cache do arquivo, se houver, e depois a rede. Manda `If-None-Match` com o ETag salvo; no 304 não emite de novo.
  - `class Cart` (imutável):
    - `add(product)`, `setQuantity(productId, q)`, `setNotes(productId, text)`, `remove(productId)`
    - `markUnavailable(List<String> productIds)`
    - `estimatedSubtotalCents`
    - `toRequest()`: `List<NewItemInput>` com `id` estável por linha, gerado ao criar a linha

- [ ] **Step 1: Write the failing tests**:
  - **Cache do cardápio:**
    - com cache, emite o cache e depois os dados novos;
    - a segunda carga manda `If-None-Match` e, no 304, não emite de novo;
    - com o cache corrompido, ignora e baixa.
  - **Carrinho:**
    - quantidade fica entre 1 e 99;
    - a observação é cortada em 140 caracteres e passa por trim;
    - a prévia soma `quantidade × preço` e aparece como "estimado".
  - **Envio:**
    - "Enviar pedido" manda um lote com os ids das linhas;
    - depois de `NetworkFailure`, o reenvio usa **os mesmos ids**;
    - com sucesso, limpa o carrinho e volta para a comanda atualizada.
  - **Produto indisponível:** `PRODUCT_UNAVAILABLE` com `productIds` marca essas linhas como indisponíveis, recarrega o cardápio e mantém as outras linhas. O envio fica bloqueado até remover as marcadas.
  - **Cardápio na tela:** agrupado por categoria (`sortOrder`); produtos sem categoria em "Outros"; a busca filtra por nome sem diferenciar maiúsculas.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar (cache em `path_provider` + arquivo JSON). **Step 4:** PASS. **Step 5:** Commit `feat(mobile): order items from the menu`.

### Task 7: Cancelar item, cancelar comanda e fechar

**Files:**
- Create: `lib/tabs/{cancel_reason_dialog,close_tab_sheet}.dart`; Modify: `lib/tabs/tab_screen.dart`; testes

**Interfaces:**
- Consumes: `TabsRepository.cancelItem/cancel/close`, `sessionProvider` (papel).
- Produces: `bool canOfferItemCancel(TabItem item, UserRole role, DateTime now)`: verdadeiro para `ADMIN`; para `EMPLOYEE`, só se `now - createdAt < 5 min`.

- [ ] **Step 1: Write the failing tests**:
  - **Janela de 5 min (`canOfferItemCancel`):** 4:59 → `true`; 5:00 → `false`; `ADMIN` sempre `true`; item cancelado → `false`.
  - **Diálogo de motivo:** exige de 3 a 200 caracteres depois do trim; o botão fica desabilitado até isso.
  - **Cancelar item:** atualiza a tela com a resposta. `CANCEL_WINDOW_EXPIRED` mostra a mensagem da A.3 e recarrega.
  - **Cancelar comanda:** `TAB_HAS_ITEMS` mostra a mensagem; com sucesso, volta para a lista.
  - **Fechar:** a folha mostra subtotal, taxa e total, e a chave "Cobrar taxa de serviço" vem ligada. Desligar zera a taxa na prévia e envia `includeServiceFee: false`. Com sucesso, mostra "Comanda fechada · R$ X" e volta para a lista. `TAB_EMPTY` mostra a mensagem.
  - **Comanda mudou em outro aparelho:** `TAB_NOT_OPEN` em qualquer uma das três ações mostra a mensagem e recarrega a comanda. A tela passa a mostrar o status novo, sem os botões de ação.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit `feat(mobile): cancel and close tabs`.

### Task 8: Documentação, verificação e PR

**Files:** `apps/mobile/README.md`, `README.md`, `CLAUDE.md`

- [ ] **Step 1:** Docs:
  - `apps/mobile/README.md`:
    - instalar o Flutter no WSL (D22);
    - `npm run mobile:gen`, `mobile:test`, `mobile:analyze`;
    - rodar com `flutter run --dart-define=API_BASE_URL=...` (emulador: `10.0.2.2`; aparelho: IP do PC na rede);
    - regerar o client quando a API mudar: `openapi:export`, depois `mobile:gen`.
  - `CLAUDE.md`:
    - estado atual (app fase 3, D22–D33);
    - padrões do mobile (repositórios, `ApiFailure` por `code`, ids por intenção);
    - roadmap: Flutter feito, depois o portal web.
  - `README.md` raiz: os scripts novos.
- [ ] **Step 2:** Verificação:
  - `flutter analyze` e `flutter test`;
  - API: `npm run build`, `npm run lint`, `npm test` e `npm run test:e2e -w apps/api` (inclui o teste do snapshot).
- [ ] **Step 3:** Smoke no emulador Android com a API local e o seed (`garcom@comandai.dev`):
  - entrar, ver o salão, abrir comanda na mesa 2, lançar 2 itens;
  - desligar o Wi-Fi do emulador, tentar lançar, religar e tentar de novo: sem duplicar;
  - cancelar um item e fechar sem taxa;
  - conferir no `GET /reports/sales` (admin) que a venda entrou.
  - Registrar o resultado no relatório. Se não houver emulador disponível, reportar e pular só este passo.
- [ ] **Step 4:** Commit `docs: document the waiter app`, push e PR para a `main`.
