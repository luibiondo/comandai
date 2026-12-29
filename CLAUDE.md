# Comandaí: contexto do projeto

> Resumo de tudo que foi conversado e decidido até aqui. Leia antes de mexer no código.
> Idioma de trabalho: português do Brasil.

## 1. Visão do produto

**Comandaí** é um sistema para restaurantes com foco em **controle de produtos** e, principalmente, **controle de comandas**.

Duas visões (papéis):

| Papel | Quem usa | Plataforma |
|---|---|---|
| `ADMIN` | caixa / dono | portal web |
| `EMPLOYEE` | garçons | app mobile |

Ideia central: no mesmo ambiente, **anotar pedidos e controlar as comandas**.

**Fora de escopo por enquanto:** integração com o financeiro do restaurante.

## 2. Decisões tomadas

- **Nome:** Comandaí (escolhido entre Comandei, Comandex, Mesaí, Salão, Fechô, Anotô).
  - Pendente: confirmar domínio `.com.br`/`.app`, nome nas lojas (App Store/Play Store) e colisão de marca no INPI.
- **Formato:** monorepo único, `comandai`.
- **Repositório:** https://github.com/luibiondo/comandai (conta pessoal, **privado**, licença **MIT**, branch `main`).
- **Gerenciador de pacotes: npm (npm workspaces). NÃO usar pnpm nem yarn.**

## 3. Stack

| Camada | Tecnologia | Status |
|---|---|---|
| Backend | TypeScript + **NestJS** + **Prisma** | decidido |
| Web (admin) | **Next.js** (App Router) + TypeScript | decidido |
| Mobile (garçom) | **Flutter** + Riverpod + `dio` + client gerado com `swagger_parser` | decidido |
| Banco | **PostgreSQL 17** | proposto, não contestado |
| Auth | **JWT** (`@nestjs/jwt`) + guards próprios, papéis `ADMIN` / `EMPLOYEE` | decidido |
| Contrato da API | **OpenAPI** (`@nestjs/swagger`) gerado a partir de schemas **Zod** | decidido |

Decididos depois:
- Web: MUI + TanStack Query (D35, D36).
- Tempo real: decidido em D17 (SSE em `GET /events`, não WebSocket); implementado na fase 2.
- Client TS do OpenAPI para o web: `openapi-typescript` + `openapi-fetch` (D36); o Dart é gerado com `swagger_parser` (D25).

## 4. Princípios de arquitetura (propostos)

1. **Multi-tenant desde o dia 1:** toda tabela de negócio com `restaurantId`. Retrofit depois é caro.
2. **Transações** nas operações críticas (fechar comanda, dividir conta, baixa de estoque).
3. **Offline-tolerante no mobile:** Wi-Fi de restaurante é ruim, então prever fila local de pedidos com sincronização posterior. Não precisa estar no MVP, mas a arquitetura deve permitir.
4. Contrato único da API (OpenAPI) em vez de tipos escritos à mão em cada app.

## 5. Estrutura do repositório

```
comandai/
├── apps/
│   ├── api/       # NestJS (porta padrão 3001)
│   ├── web/       # Next.js (porta 3000)
│   └── mobile/    # Flutter (fora do workspace npm; app do garçom, fase 3)
├── packages/      # código compartilhado (vazio por enquanto)
├── docker-compose.yml   # Postgres 17 (user/senha/db: comandai)
├── .env.example         # DATABASE_URL, JWT_SECRET, ACCESS/REFRESH_TOKEN_EXPIRES_IN, PORT=3001
├── package.json         # npm workspaces: apps/api, apps/web, packages/*
├── package-lock.json
├── .nvmrc               # Node 22
└── README.md
```

Scripts da raiz: `dev:api`, `dev:web`, `build`, `lint`, `test`, `db:up`, `db:down`, `db:migrate`, `db:seed`, `db:studio`.

## 6. Estado atual

Feito:
- Repositório criado no GitHub (privado, MIT) e clonado localmente.
- Estrutura inicial do monorepo commitada e enviada (`chore: estrutura inicial do monorepo`):
  - `apps/api`: NestJS 12 gerado pelo CLI, **ESM** (imports relativos terminam em `.js`), testes com **Vitest**, lint com **oxlint**. Pacote `@comandai/api`, porta 3001.
  - `apps/web`: Next.js 16 (App Router, `src/`, Turbopack, ESLint, **sem Tailwind**, já que a lib de UI ainda não foi decidida). Pacote `@comandai/web`, porta 3000.
  - `apps/mobile`: só README (Flutter gerado depois, na fase 3).
  - Cada app tem um `AGENTS.md` gerado pelo framework, com dicas da versão atual. Ler antes de mexer.
  - `build`, `lint`, `test` e `test:e2e` da API passando.
- Prisma configurado e banco modelado (`apps/api/prisma/schema.prisma`, migration `init`):
  - **Prisma 7.10** (estável). O `latest` do npm para o CLI `prisma` aponta para um RC do Prisma 8: **não** atualizar com `@latest`.
  - Generator `prisma-client` (ESM), client gerado em `apps/api/src/generated/prisma` (ignorado no git e recriado no `postinstall`). Importar de `../generated/prisma/client.js`.
  - Driver adapter `@prisma/adapter-pg`. `PrismaService` global (`src/prisma/`) e `ConfigModule` lendo o `.env` da raiz.
  - Config em `apps/api/prisma7.config.ts` (carrega o `.env` da raiz; o Prisma 7 não carrega sozinho).
  - Models: `Restaurant`, `User`, `DiningTable` (mesa), `Category`, `Product`, `Tab` (comanda), `TabItem` (item da comanda). Tabelas/colunas em snake_case no Postgres.
  - Decisões: IDs UUID v7 (permitem o mobile gerar IDs offline); dinheiro em centavos (`Int`); isolamento multi-tenant por `restaurantId` na camada de serviço; `TabItem.unitPriceCents` guarda o preço do momento do pedido; itens são cancelados (`canceledAt`), não apagados; e-mail de usuário único no sistema todo.
  - Constraints no banco: só uma comanda `OPEN` por número por restaurante (índice único parcial, preview `partialIndexes`), além de CHECKs de preço ≥ 0 e quantidade > 0, que existem só na migration.
  - `overrides` na raiz força `effect@^3.22.5` (vulnerabilidade alta no `effect` puxado pelo `@prisma/config`). Remover quando o Prisma atualizar a dependência.
- Auth (JWT + papéis) e Swagger:
  - Escolhido `@nestjs/jwt` + guards próprios em vez dos pacotes novos `@nestjs/authentication`/`@nestjs/authorization` (0.1.x, recém-lançados). Reavaliar quando estabilizarem.
  - Endpoints: `POST /auth/login` (público, limite de 5 tentativas/min por IP + e-mail), `POST /auth/refresh` e `POST /auth/logout` (públicos, recebem o refresh token), `GET /auth/me`, `GET /users` e `POST /users` (só `ADMIN`, sempre no restaurante de quem chama).
  - `JwtAuthGuard` global (rotas protegidas por padrão) recarrega o usuário do banco a cada requisição: desativar (`isActive=false`) ou mudar o papel vale na hora. `RolesGuard` global lê o `@Roles()`.
  - Access token: JWT HS256, payload com `sub` (id do usuário) e `ver` (versão de sessão do usuário, ver `revokeAllSessions`), validade `ACCESS_TOKEN_EXPIRES_IN` (padrão 15m).
  - Refresh token: opaco (256 bits), guardado só como hash SHA-256 na tabela `refresh_tokens`, validade `REFRESH_TOKEN_EXPIRES_IN` (padrão 30d, renovada a cada troca). Cada login abre uma família (`familyId`) e cada troca gera um token novo (rotação).
  - Reapresentar um refresh token já trocado: até 30s depois do primeiro uso é tratado como retry de rede ou requisição paralela e devolve par novo (Wi-Fi ruim, princípio 3). Depois disso é tratado como vazamento e a família inteira é revogada. `logout` revoga a família.
  - Senha: scrypt do `node:crypto` (`src/auth/password.ts`), parâmetros gravados no hash. Login devolve a mesma mensagem para e-mail inexistente, senha errada ou usuário inativo.
  - Env validado com Zod na subida (`src/config/env.ts`): a API não sobe sem `DATABASE_URL` ou com `JWT_SECRET` < 32 caracteres.
  - Swagger UI em `/docs`, JSON em `/docs/json` (desligado em `NODE_ENV=production`). Schemas Zod com `.meta({ id })` viram componentes nomeados no OpenAPI.
  - Seed de desenvolvimento (`npm run db:seed`): restaurante exemplo, `admin@comandai.dev` / `garcom@comandai.dev` (senha `comandai123`), 10 mesas e cardápio.
  - No Prisma 7, `migrate dev` não roda mais o `generate`: o script `db:migrate` tem um hook `postdb:migrate` que gera o client.
- API do app do garçom (fase 1, plano `docs/superpowers/plans/2026-12-01-api-app-routes.md`), 11 rotas em `apps/api/src/{restaurant,catalog,dining-tables,tabs}`:
  - `GET /restaurant`, `GET /catalog` (304 com `If-None-Match`), `GET /dining-tables`, `GET /tabs`, `POST /tabs`, `GET|PATCH /tabs/:id`, `POST /tabs/:id/items`, `POST /tabs/:id/items/:itemId/cancel`, `POST /tabs/:id/close`, `POST /tabs/:id/cancel`. Contrato testado em `test/openapi.e2e-spec.ts`.
  - Migrations extras: `add_tab_closing_fields` (taxa de serviço, motivo do cancelamento, totais congelados) e `add_tab_item_seq` (itens ordenados por `seq`).
  - Decisões aprovadas (D1 a D9):
    - D1: `ADMIN` e `EMPLOYEE` fecham a comanda (`closedBy` registra quem).
    - D2: `EMPLOYEE` cancela item só até 5 min após o lançamento; depois, só `ADMIN`. Motivo obrigatório.
    - D3: `EMPLOYEE` cancela comanda só sem item ativo; `ADMIN` sempre. Motivo obrigatório.
    - D4: taxa de serviço por restaurante (padrão 10%), na pré-conta, dispensável no fechamento; totais congelados ao fechar.
    - D5: número da comanda opcional ao abrir (usa o menor livre entre as abertas).
    - D6: o app manda o próprio `id` (UUID v7) ao abrir comanda e lançar item; reenviar não duplica.
    - D7: sem cancelamento parcial (cancela a linha e relança).
    - D8: e2e contra Postgres real (`comandai_test`).
    - D9: fora da fase 1: tempo real, transferir item, juntar comandas, status de cozinha/bar, dividir conta, pagamentos.
  - Seed: 2 comandas abertas de exemplo (nº 1 na mesa 1 com itens; nº 50 sem mesa), idempotente.
- API do portal web/admin (fase 2, plano `docs/superpowers/plans/2026-12-16-api-admin-routes.md`), rotas em `apps/api/src/{restaurant,categories,products,dining-tables,users,auth,tabs,reports,events,maintenance}`:
  - Rotas: `PATCH /restaurant`; CRUD de `/categories` e `/products` (sem DELETE de produto); `POST|PATCH /dining-tables` (`GET` aceita `includeInactive`, só vale para `ADMIN`); `PATCH /users/:id` e `POST /users/:id/password`; `PATCH /auth/me/password`; `POST /auth/signup` (público); `GET /tabs` com `closedFrom`/`closedTo`; `POST /tabs/:id/reopen`; `GET /reports/sales`; `GET /events` (SSE). Contrato testado em `test/openapi.e2e-spec.ts`.
  - Decisões aprovadas (D10 a D21):
    - D10: só categoria é excluída de verdade (produtos ficam sem categoria); produto, mesa e usuário só desativam (`isActive=false`).
    - D11: desativar mesa com comanda aberta dá 409 `DINING_TABLE_HAS_OPEN_TABS`.
    - D12: `ADMIN` não desativa a si mesmo nem muda o próprio papel (409 `SELF_LOCKOUT`); desativar alguém derruba as sessões dele na hora. O restaurante nunca fica sem `ADMIN` ativo: rebaixar ou desativar um `ADMIN` trava as linhas dos `ADMIN`s ativos (`FOR UPDATE`, por id) e, se não sobrar outro, dá 409 `LAST_ADMIN` (só acontece numa corrida entre dois `ADMIN`s).
    - D13: `ADMIN` define senha nova de qualquer funcionário (derruba as sessões dele); cada um troca a própria informando a atual (derruba as outras sessões e devolve tokens novos para o aparelho).
    - D14: reabrir comanda só por `ADMIN`, só `CLOSED`, com motivo; apaga os totais congelados (o novo fechamento recalcula com a taxa atual) e registra quem, quando e por quê. Cancelada não reabre.
    - D15: relatório por dia operacional: fuso por restaurante (`timezone`, padrão `America/Sao_Paulo`) e `dayCutoffHour` (padrão 5): o que fecha de madrugada conta no dia anterior. Venda conta pela data de fechamento.
    - D16: vendas por garçom = itens que cada um lançou, mais quantas comandas fechou; a taxa de serviço só aparece no total do período.
    - D17: tempo real por SSE, evento só com `{ type, tabId, at }` (o cliente busca o detalhe). Uma instância da API por enquanto (eventos em memória).
    - D18: `POST /auth/signup` cria restaurante e primeiro `ADMIN` (limite de 3 por hora por IP).
    - D19: job diário (03:00) apaga refresh tokens expirados e os revogados há mais de 7 dias.
    - D20: CORS por `WEB_ORIGINS` (lista separada por vírgula; padrão `http://localhost:3000`).
    - D21: fora da fase 2: pagamentos, dividir conta, estoque, cozinha/bar, "esqueci a senha" por e-mail, vários restaurantes por usuário, exportar relatório.
  - Padrões novos:
    - Eventos de comanda são publicados **depois do commit** por `TabEventsPublisher`, nunca de dentro da transação; reenvio idempotente que não muda nada não emite.
    - `lockTab` (`src/tabs/tab-lock.ts`) trava a comanda em qualquer status (hoje só o reabrir usa); `lockOpenTab` continua para escrever em comanda aberta (inclusive fechar e cancelar).
    - `revokeAllSessions` (`src/auth/sessions.ts`) revoga os refresh tokens e incrementa `users.session_version`; o JWT leva o claim `ver` e o guard recusa token com versão antiga, então o access token também morre na hora.
    - Relatórios comparam `closed_at` como `timestamp` UTC, nunca `timestamptz`, para não depender do fuso da sessão do Postgres.
    - 401 e 429 também saem no formato `ErrorResponse`: o `JwtAuthGuard` lança `UnauthorizedException('Não autenticado')` e as rotas com limite usam `ApiThrottlerGuard` (`src/auth/guards/throttler.guard.ts`), que responde 429 com `code` `TOO_MANY_REQUESTS`.
    - O app sobe com `forceCloseConnections` (`APP_OPTIONS` em `src/configure-app.ts`): sem isso, um `/events` aberto trava o desligamento.
    - `timezone` aceita só nomes IANA (com `/`) e `UTC`; offsets ("-03:00") e abreviações ("EST") dão 400.
  - Seed: também cria 14 comandas fechadas nos últimos 7 dias (itens lançados pelos dois usuários, totais congelados) para o relatório ter dados; idempotente.
- App do garçom (fase 3, plano `docs/superpowers/plans/2026-12-21-mobile-app.md`), em `apps/mobile` (Flutter, fora do workspace npm):
  - Ambiente: Flutter 3.50.3 stable para Linux no WSL (`~/development/flutter`, na frente do `PATH`; o do Windows em `/mnt/c` não roda no WSL). Scripts da raiz: `mobile:gen` (pub get + `swagger_parser` + `build_runner`), `mobile:test`, `mobile:analyze`. Rodar: `flutter run --dart-define=API_BASE_URL=...` (padrão `http://10.0.2.2:3001`, emulador; em aparelho, IP do PC na rede). Detalhes em `apps/mobile/README.md`.
  - Contrato: `npm run openapi:export -w apps/api` escreve `apps/mobile/openapi/comandai.json` (Node >= 22.6, `--experimental-strip-types`); o e2e `openapi-snapshot` falha se o snapshot estiver velho. `buildOpenApiDocument` (`apps/api/src/swagger.ts`) tira `additionalProperties:false` dos componentes (apps instalados toleram campos novos) e reescreve refs anuláveis como `anyOf:[{$ref},{enum:[null]}]` (o Dart gera `UserRef?`/`DiningTableRef?`). Enums gerados são `sealed` `XKnown`/`XUnknown` (`unknown_enum_values: preserve`). `lib/api/generated/` nunca se edita à mão.
  - Decisões aprovadas (D22 a D33):
    - D22: Flutter para Linux dentro do WSL; `analyze`/`test` rodam no WSL, o app roda em emulador Android no Windows (via `adb`) ou aparelho na rede.
    - D23: Android primeiro; `ios/` existe, mas build e loja iOS ficam para depois.
    - D24: estado com Riverpod (`flutter_riverpod`, providers à mão, sem `riverpod_generator`).
    - D25: client gerado com `swagger_parser` (Dart puro, sem Java) do snapshot versionado; código gerado commitado.
    - D26: refresh token no `flutter_secure_storage`, access token em memória; interceptor faz um único refresh para várias 401 simultâneas. Ao abrir, tenta `POST /auth/refresh`; se falhar, login.
    - D27: online com reenvio seguro (ids presos à intenção); fila persistente fica para a próxima fase, e a arquitetura (repositórios + ids do app) já permite.
    - D28: puxar para atualizar, recarregar ao voltar e consultar a cada 15 s enquanto a tela está visível; SSE fica para o portal web.
    - D29: telas: login, salão, comandas abertas, abrir comanda, comanda (itens, pré-conta, trocar mesa/nome), lançar itens (cardápio, busca, carrinho), cancelar item/comanda, fechar (taxa liga/desliga), sair.
    - D30: cardápio em cache de arquivo por restaurante, com `ETag`/`If-None-Match` (304); abre com o salvo e atualiza em segundo plano.
    - D31: `ADMIN` entra e usa as mesmas telas, sem telas de gestão; cancelar item fora da janela de 5 min só aparece para `ADMIN`.
    - D32: testes unitários e de widget com `http_mock_adapter`/`mocktail`; sem teste automático contra a API real, só smoke manual no emulador com o seed.
    - D33: fora da fase 3: fila offline persistente, SSE no app, histórico, telas de admin, impressão, push, dividir conta, pagamentos, iOS na loja.
  - Padrões novos: ver "Padrões do app (`apps/mobile`)" na seção 8.
  - Smoke no emulador Android feito com o APK de release gerado no CI (passo a passo em `apps/mobile/README.md`). Pendente: assinatura de release e `API_BASE_URL` de produção.
  - A API escuta em `0.0.0.0`: com o padrão (`::`), o WSL não repassa a porta ao `127.0.0.1` do Windows e o emulador não a alcança.
- CI (`.github/workflows/ci.yml`, GitHub Actions, em todo PR e push na `main`):
  - Jobs: API e web (lint, build, testes), e2e da API em 2 partes (`--shard`, cada uma com o próprio Postgres 17) app (lockfile, client gerado em dia, `analyze`, testes) e APK, e `Portal e2e` (Playwright). `CI ok` junta o resultado de todos: é o check a exigir na proteção da `main`.
  - A versão do Flutter fica fixa no workflow (`flutter-version`): ao atualizar o Flutter local, atualizar lá também.
  - Job `APK Android (release)`: gera `comandai-apk-teste` (emulador, `10.0.2.2:3001`) e `comandai-apk-celular` (celular no cabo USB com `adb reverse`, `127.0.0.1:3001`), com chave de debug, só para teste.
- Portal web (fase 4, plano `docs/superpowers/plans/2026-12-29-web-portal.md`), em `apps/web`:
  - Telas: login, cadastro, comandas ao vivo, comanda, lançar itens, histórico, vendas, cardápio, mesas, equipe, configurações. Detalhes em `apps/web/README.md`.
  - Decisões aprovadas (D34 a D43):
    - D34: refresh token em cookie `httpOnly` gravado pelo Next (`/api/session/*`); access token em memória; o navegador chama a API direto.
    - D35: MUI. D36: TanStack Query + `openapi-typescript`/`openapi-fetch`, do mesmo snapshot do app.
    - D37: SSE por `fetch`, só invalida consultas; consulta a cada 30 s enquanto estiver fora.
    - D38: só `ADMIN` entra. D39/D40: todas as telas, inclusive abrir comanda e lançar itens.
    - D41: Vitest + Playwright contra a API real, no CI (`Portal e2e`).
    - D42: fora da fase: pagamentos, dividir conta, estoque, impressão, exportação, "esqueci a senha", tema escuro.
    - D43: `TRUST_PROXY` na API (padrão 0) e o Next repassa `X-Forwarded-For`, para os limites por IP valerem por cliente.

## 7. Próximos passos (em ordem)

1. ~~Primeiro commit e push (`chore: estrutura inicial do monorepo`).~~ Feito.
2. ~~Configurar Prisma em `apps/api` e **modelar o banco**: restaurante, usuário, mesa, comanda, item da comanda, produto (e categoria).~~ Feito.
3. ~~Auth (JWT + papéis) e Swagger/OpenAPI.~~ Feito.
4. ~~API do app (rotas do garçom).~~ Feito (plano `2026-12-01-api-app-routes`).
5. ~~API do web/admin (fase 2).~~ Feito (plano `2026-12-16-api-admin-routes`).
6. ~~App do garçom em Flutter (fase 3).~~ Feito (plano `2026-12-21-mobile-app`).
7. ~~Portal web (Next.js, fase 4).~~ Feito (plano `2026-12-29-web-portal`).

## 8. Convenções

- Responder e comentar em português; identificadores de código (models, tabelas, variáveis) em inglês.
- Sempre `npm` (`npm install`, `npm run ... -w apps/api`). Nunca `pnpm`.
- Commits **em inglês**, curtos, no padrão convencional (`chore:`, `feat:`, `fix:`, `docs:`).
- Sempre criar uma branch nova para cada funcionalidade e, após o push da branch, abrir PR para a `main`, pois ela é protegida.
- **NUNCA** subir arquivos sensíveis como `.env` (usar `.env.example`). Manter o `.gitignore` cobrindo esses arquivos.
- Padrões da API (`apps/api`):
  - Toda rota exige login. Use `@Public()` para liberar e `@Roles([UserRole.ADMIN])` para restringir por papel. Pegue o usuário com `@CurrentUser()`.
  - **Toda query de negócio filtra por `user.restaurantId`** (vindo do token, nunca do corpo da requisição).
  - Entrada validada com Zod: `@Body({ schema: algumSchema })`. Resposta documentada com `@ApiOkResponse({ standardSchema: ... })`. Dê `.meta({ id: 'Nome' })` aos schemas para virarem componentes no OpenAPI.
  - Nunca devolver `passwordHash`: use um `select` explícito.
  - Erros de negócio: lance `DomainError` (`src/common/domain-error.ts`) com `code` estável (ex.: `TAB_NOT_OPEN`); o app decide pelo `code`, nunca pelo texto. Corpo no formato `ErrorResponse` (`productIds` opcional); documente com `@ApiNotFoundResponse({ standardSchema: errorResponseSchema })` etc.
  - Escrita em comanda: dentro de transação, trave a comanda com `lockOpenTab` (`src/tabs/tab-lock.ts`, row lock) antes de alterar itens, totais ou status.
  - Idempotência: ids enviados pelo app (`OpenTabRequest.id`, `NewTabItem.id`) devem ser **UUID v7**; reenviar o mesmo id devolve a comanda atual (201), mesmo se ela já fechou ou o produto foi desativado.
  - Descreva campos não óbvios dos schemas com `.meta({ description })` (em português), para chegar aos clients gerados.
  - Evento de comanda: emita com `TabEventsPublisher` só depois da transação confirmar. Trave comanda de qualquer status com `lockTab`.
  - Senha trocada ou redefinida, ou usuário desativado: chame `revokeAllSessions` (derruba refresh tokens e access tokens). Mudança de papel não precisa: o guard recarrega o papel a cada requisição. Senha nunca vai em log nem em resposta.
  - Busca por texto ou unicidade sem caixa: o `mode: 'insensitive'` do Prisma vira `ILIKE` sem escape. Para comparar igualdade use `lower(col) = lower($1)` em `$queryRaw`; para `contains`, passe o valor por `escapeLike` (`src/common/like.ts`).
  - Rate limit: use `@UseGuards(ApiThrottlerGuard)`, nunca o `ThrottlerGuard` puro (o 429 dele não segue o `ErrorResponse`).
  - Rotas de `ADMIN`: `@Roles([UserRole.ADMIN])` e documente o 403 com `ErrorResponse`. Recurso de outro restaurante responde 404, nunca 403.
  - Datas de calendário (`YYYY-MM-DD`) valem no fuso do restaurante; consultas de relatório usam `timestamp` UTC.
  - Testes e2e (`npm run test:e2e -w apps/api`) usam Postgres real (`npm run db:up`) e **não** podem rodar em paralelo com outra execução (banco de teste compartilhado).
- Padrões do app (`apps/mobile`):
  - Um repositório fino por recurso (`lib/*/..._repository.dart`) sobre o `dioProvider`. Todo erro sai como `ApiFailure` (`ApiError`, `NetworkFailure`, `UnauthenticatedFailure`); o app decide pelo `code`, nunca pelo texto. Mensagens em `lib/core/messages.dart`.
  - Ids (`OpenTabRequest.id`, `NewTabItem.id`) são UUID v7 gerados **uma vez por intenção** e reusados em todo reenvio. Falha ambígua (tudo que não é rejeição de negócio, `isBusinessRejection` em `lib/core/api_error.dart`) trava o carrinho / formulário de abrir comanda para o reenvio ser idêntico; "Descartar pedido" é a saída.
  - `PATCH /tabs/:id` passa pelo `dio` direto com `TabPatch`/`Change<T>`, porque `null` significa limpar o campo.
  - Polling de 15 s só com a rota visível e o app em primeiro plano; recarrega ao voltar.
  - Sheets não fecham enquanto salvam. Localização pt-BR vem de `GlobalMaterialLocalizations.delegates` (`package:material_ui`).
  - Dinheiro em centavos; totais mostrados vêm da API (único cálculo local: prévia "estimado" do carrinho). Refresh token só no `flutter_secure_storage`; nunca gravar senha.
  - Mudou o contrato da API: `openapi:export`, depois `mobile:gen` e `web:gen`, e commitar o JSON e o código gerado.
- Padrões do portal (`apps/web`):
  - Telas em `src/features/*`; as páginas em `src/app` só as montam. Chame a API com `unwrap(api.GET(...))`; escritas com `useAction`/`useTabAction`, que recarregam as listas também quando a API recusa.
  - Refresh token nunca no corpo de uma resposta nem no JavaScript; access token nunca em storage. Rotas `/api/session/*` conferem o `Origin`.
  - Erro decidido pelo `code`: mensagem nova em `src/lib/messages.ts`; erro de campo com `codeFields` ou `FieldError`.
  - Falha ambígua ao abrir comanda ou lançar itens trava o formulário e reenvia o corpo idêntico.
  - Datas de calendário só por `src/lib/dates.ts`, no fuso do restaurante.
