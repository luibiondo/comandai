# API do portal web (admin): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar as rotas que o portal web do caixa/dono (`ADMIN`) precisa: configurar o restaurante, cuidar de cardápio, mesas e equipe, consultar e reabrir comandas, ver relatórios de vendas e acompanhar o salão ao vivo. Fecha a "API completa" (fase 2 do roadmap).

**Architecture:** Mesmo padrão da fase 1 (`docs/superpowers/plans/2026-12-01-api-app-routes.md`): um módulo Nest por recurso, controller fino, service com Prisma, schemas Zod que validam a entrada e documentam a saída, erros de regra com `DomainError` + `code`. Rotas de gestão ficam em módulos próprios (`categories`, `products`), e as que estendem recursos existentes entram nos módulos atuais (`restaurant`, `dining-tables`, `users`, `tabs`, `auth`). Tempo real por SSE com eventos emitidos depois do commit.

**Tech Stack:** NestJS 12 (ESM), Prisma 7.10 + Postgres 17, Zod 4, `@nestjs/swagger` 12, `@nestjs/event-emitter` 12, `@nestjs/schedule` 12, Vitest + Supertest (e2e em Postgres real).

**Spec:** Parte A deste documento + `CLAUDE.md` (seção 8: padrões da API).

## Global Constraints

- Branch `feat/admin-api` a partir da `main`; PR para a `main` ao final. Commits em inglês, padrão convencional.
- Sempre `npm` (`npm run ... -w apps/api`). Prisma fixo em 7.10: nunca instalar com `@latest`.
- ESM: imports relativos terminam em `.js`. Client do Prisma importado de `../generated/prisma/client.js`.
- Mudança de schema: `npm run db:migrate -- --name <nome>` (o hook roda o `generate`). Nunca editar migration já aplicada.
- Rotas novas exigem login; as marcadas "ADMIN" usam `@Roles([UserRole.ADMIN])` no controller ou na rota. `EMPLOYEE` recebe **403** nelas.
- **Toda query filtra por `user.restaurantId` vindo do token.** Recurso de outro restaurante responde **404**, nunca 403.
- Entrada: `@Body({ schema })`, `@Query({ schema })` (schema de query **sem** `.meta({ id })`, para virar parâmetros no OpenAPI), `@Param('id', { schema: idParamSchema })`. Saída: `@Api*Response({ standardSchema })`, inclusive erros com `errorResponseSchema`. Todo schema de body/resposta exportado tem `.meta({ id: 'Nome' })`. Campos não óbvios têm `.meta({ description })` em português.
- Dinheiro em centavos (`Int`). Datas-hora em ISO 8601 (UTC). Datas de calendário (`YYYY-MM-DD`) interpretadas no fuso do restaurante.
- Mensagens em pt-BR. Erros de negócio com `DomainError` e `code` estável (seção A.4).
- Usuários aparecem como `User` (sem `passwordHash`) ou `UserRef`.
- e2e em Postgres real (`comandai_test`), nunca duas execuções ao mesmo tempo.

## Review Focus

1. **Papel:** toda rota "ADMIN" responde 403 para `EMPLOYEE` e não altera nada. Um teste por controller.
2. **Acesso entre restaurantes:** id de categoria, produto, mesa, usuário ou comanda de outro restaurante responde 404 em leitura e escrita, e o relatório e os eventos nunca misturam restaurantes.
3. **Reabrir e fechar de novo:** comanda reaberta aceita itens, e o novo fechamento recalcula e congela os totais com a taxa atual. Reabrir com o número tomado por outra comanda aberta dá 409 `TAB_NUMBER_IN_USE`.
4. **Virada do dia no relatório:** comanda fechada às 01:30 (fuso do restaurante, corte às 05:00) conta no dia anterior; itens cancelados e comandas canceladas ficam fora; a soma dos dias bate com o total.
5. **Evento só depois do commit:** operação que falha (409/422/rollback) não emite evento; quem está ouvindo recebe só eventos do próprio restaurante.

---

# Parte A: contrato

## A.1 Decisões para validar

| # | Decisão | Recomendação | Alternativa |
|---|---|---|---|
| D10 | Excluir itens de cadastro | Só **categoria** é excluída de verdade (produtos ficam "sem categoria"). Produto, mesa e usuário só **desativam** (`isActive=false`), porque aparecem em comandas antigas. | Permitir excluir o que nunca foi usado |
| D11 | Desativar mesa com comanda aberta | Bloquear: 409 `DINING_TABLE_HAS_OPEN_TABS` | Permitir; a comanda segue na mesa inativa |
| D12 | Proteções na equipe | O ADMIN não pode desativar a si mesmo nem mudar o próprio papel (409 `SELF_LOCKOUT`), para o restaurante nunca ficar sem admin. Desativar alguém **derruba as sessões** dele na hora. | Sem proteção |
| D13 | Senha | ADMIN define uma senha nova para qualquer funcionário (derruba as sessões dele). Cada usuário troca a própria informando a atual; isso derruba as outras sessões e devolve um par de tokens novo para o aparelho atual. | Fluxo de "esqueci a senha" por e-mail (fica para depois) |
| D14 | Reabrir comanda | Só ADMIN, só comanda `CLOSED`, motivo obrigatório. Volta para `OPEN`, apaga os totais congelados e registra quem reabriu, quando e por quê. Comanda cancelada não reabre. | Também reabrir canceladas |
| D15 | Relatório: virada do dia | Fuso por restaurante (padrão `America/Sao_Paulo`) e **hora de corte** configurável (padrão **05:00**): o que fecha de madrugada conta no dia anterior. Venda conta pela data de fechamento. | Virada à meia-noite |
| D16 | Relatório: vendas por garçom | Por quem **lançou** os itens (valor dos itens ativos), mais quantas comandas cada um fechou. A taxa de serviço aparece só no total do período. | Atribuir a comanda inteira a quem fechou |
| D17 | Tempo real | **SSE** (`GET /events`, servidor → cliente, mesma autenticação Bearer). O evento leva só `{ type, tabId, at }`; o cliente busca o detalhe. Uma instância da API por enquanto (eventos em memória). | WebSocket (socket.io) |
| D18 | Cadastro de restaurante | **Autoatendimento**: `POST /auth/signup` público (com limite de tentativas) cria o restaurante e o primeiro ADMIN e já devolve os tokens. | Sem rota: restaurantes criados por script nosso |
| D19 | Limpeza de refresh tokens | Job diário (03:00) apaga tokens expirados e os revogados há mais de 7 dias. | Limpar na hora do login |
| D20 | CORS | Origens liberadas por variável `WEB_ORIGINS` (lista separada por vírgula; padrão `http://localhost:3000`). | Liberar tudo em dev |
| D21 | Fora da fase 2 | Pagamentos/formas de pagamento, dividir conta, estoque, cozinha/bar, "esqueci a senha" por e-mail, vários restaurantes por usuário, exportar relatório (CSV/PDF). | — |

## A.2 Convenções

- Mesmas da fase 1 (erro padrão `ErrorResponse`, idempotência das rotas de comanda, paginação por cursor no histórico).
- Listas de cadastro (`/categories`, `/products`, mesas, usuários) **não** são paginadas: um restaurante tem dezenas a poucas centenas de registros.
- `PATCH` recusa corpo vazio (400) e aceita `null` só nos campos que podem ser limpos.
- Rotas novas "ADMIN": tudo de cadastro e gestão abaixo, exceto onde a tabela diz "todos".

## A.3 Rotas

| Método e rota | Quem | Request | Resposta |
|---|---|---|---|
| `PATCH /restaurant` | ADMIN | `UpdateRestaurantRequest` | 200 `Restaurant` |
| `GET /categories` | ADMIN | — | 200 `Category[]` |
| `POST /categories` | ADMIN | `CreateCategoryRequest` | 201 `Category` |
| `PATCH /categories/:id` | ADMIN | `UpdateCategoryRequest` | 200 `Category` |
| `DELETE /categories/:id` | ADMIN | — | 204 |
| `GET /products` | ADMIN | query `ListProductsQuery` | 200 `Product[]` |
| `POST /products` | ADMIN | `CreateProductRequest` | 201 `Product` |
| `PATCH /products/:id` | ADMIN | `UpdateProductRequest` | 200 `Product` |
| `GET /dining-tables` | todos | query `{ includeInactive?: boolean }` (só ADMIN pode usar `true`; para EMPLOYEE é ignorado) | 200 `DiningTableStatus[]` (ganha `isActive`) |
| `POST /dining-tables` | ADMIN | `CreateDiningTableRequest` | 201 `DiningTableStatus` |
| `PATCH /dining-tables/:id` | ADMIN | `UpdateDiningTableRequest` | 200 `DiningTableStatus` |
| `PATCH /users/:id` | ADMIN | `UpdateUserRequest` | 200 `User` |
| `POST /users/:id/password` | ADMIN | `SetPasswordRequest` | 204 |
| `PATCH /auth/me/password` | todos | `ChangeOwnPasswordRequest` | 200 `TokenResponse` |
| `POST /auth/signup` | público | `SignupRequest` | 201 `LoginResponse` |
| `GET /tabs` | todos | `ListTabsQuery` ganha `closedFrom?`, `closedTo?` (datetime) | 200 `TabPage` |
| `POST /tabs/:id/reopen` | ADMIN | `ReopenTabRequest` | 200 `TabDetail` |
| `GET /reports/sales` | ADMIN | query `SalesReportQuery` | 200 `SalesReport` |
| `GET /events` | todos | — | 200 `text/event-stream` |

Já existentes que o portal usa: `/auth/login|refresh|logout|me`, `GET|POST /users`, `GET /restaurant`, `GET /catalog`, `GET /tabs`, `GET /tabs/:id` e as rotas de comanda da fase 1 (o caixa também lança, fecha e cancela).

### DTOs

```ts
// Restaurante
Restaurant                { id; name; serviceFeePercent: int; timezone: string; dayCutoffHour: int }  // ganha 2 campos
UpdateRestaurantRequest   { name?: string 1..80 (trim); serviceFeePercent?: int 0..30;
                            timezone?: string (IANA válido, ex. "America/Sao_Paulo"); dayCutoffHour?: int 0..11 }  // ao menos 1

// Categorias
Category                  { id; name; sortOrder: int; productCount: int /* ativos */ }   // por sortOrder, nome
CreateCategoryRequest     { name: string 1..60 (trim); sortOrder?: int 0..9999 (padrão: último + 1) }
UpdateCategoryRequest     { name?: string 1..60; sortOrder?: int 0..9999 }               // ao menos 1

// Produtos
Product                   { id; categoryId: uuid | null; name; description: string | null; priceCents: int;
                            isActive: boolean; createdAt; updatedAt }                     // por nome
ListProductsQuery         { categoryId?: uuid; active?: boolean; q?: string 1..80 /* nome contém, sem caixa */ }
CreateProductRequest      { name: string 1..80 (trim); description?: string 1..500 (trim);
                            priceCents: int 0..10_000_000; categoryId?: uuid }
UpdateProductRequest      { name?; description?: string | null; priceCents?; categoryId?: uuid | null; isActive?: boolean } // ao menos 1

// Mesas
DiningTableStatus         { ...fase 1; isActive: boolean }
CreateDiningTableRequest  { number: int 1..9999 }
UpdateDiningTableRequest  { number?: int 1..9999; isActive?: boolean }                    // ao menos 1

// Usuários e senhas
UpdateUserRequest         { name?: string 1..120 (trim); role?: 'ADMIN' | 'EMPLOYEE'; isActive?: boolean }  // ao menos 1
SetPasswordRequest        { password: string 8..128 }
ChangeOwnPasswordRequest  { currentPassword: string 1..128; newPassword: string 8..128 }
SignupRequest             { restaurantName: string 1..80; name: string 1..120; email; password: string 8..128 }

// Comandas
ReopenTabRequest          { reason: string 3..200 (trim) }
TabDetail                 ganha { reopenedAt: datetime | null; reopenedBy: UserRef | null; reopenReason: string | null }

// Relatório
SalesReportQuery          { from: date "YYYY-MM-DD"; to: date "YYYY-MM-DD" (inclusivo; to ≥ from; até 366 dias) }
SalesReport {
  from; to; timezone; dayCutoffHour;
  totals:     { tabCount; subtotalCents; serviceFeeCents; totalCents; averageTicketCents /* round(total/tabCount), 0 se vazio */ };
  byDay:      { date: "YYYY-MM-DD"; tabCount; subtotalCents; serviceFeeCents; totalCents }[];   // todos os dias do período, inclusive zerados
  byProduct:  { productId; productName; quantity; totalCents }[];                             // itens ativos de comandas CLOSED, por totalCents desc
  byEmployee: { user: UserRef; itemQuantity; itemsTotalCents; tabsClosed }[];                 // por itemsTotalCents desc
}

// Tempo real
TabEvent  { type: 'tab.opened' | 'tab.updated' | 'tab.items_added' | 'tab.item_canceled'
                | 'tab.closed' | 'tab.canceled' | 'tab.reopened';
            tabId: uuid; at: datetime }
```

### Detalhe por rota

**`PATCH /restaurant`**: `timezone` validado com `Intl.DateTimeFormat(undefined, { timeZone })` (inválido → 400). Mudar a taxa não altera comandas já fechadas (totais congelados).

**`/categories`**: nome único por restaurante, sem diferenciar caixa → 409 `CATEGORY_NAME_IN_USE`. `DELETE` apaga e os produtos dela ficam com `categoryId: null` (a FK já faz `SET NULL`); categoria inexistente → 404 `CATEGORY_NOT_FOUND`.

**`/products`**: `categoryId` de outro restaurante ou inexistente → 404 `CATEGORY_NOT_FOUND`. Produto inexistente → 404 `PRODUCT_NOT_FOUND`. Mudar o preço não altera itens já lançados. Desativar tira do `/catalog` na hora; itens já lançados continuam.

**Mesas**: número único por restaurante → 409 `DINING_TABLE_NUMBER_IN_USE`. Desativar mesa com comanda aberta → 409 `DINING_TABLE_HAS_OPEN_TABS` (D11). Mesa inexistente → 404 `DINING_TABLE_NOT_FOUND`.

**`PATCH /users/:id`**: o próprio usuário mudando `role` ou `isActive=false` → 409 `SELF_LOCKOUT` (D12). `isActive=false` revoga todas as famílias de refresh token do usuário na mesma transação. Usuário inexistente → 404 `USER_NOT_FOUND`.
- Ajuste junto: `POST /users` passa a responder 409 com `code: EMAIL_IN_USE` (hoje é um `ConflictException` sem code).

**`POST /users/:id/password`**: o próprio usuário → 409 `SELF_LOCKOUT` (deve usar `/auth/me/password`). Grava o hash e revoga todas as sessões dele.

**`PATCH /auth/me/password`**: senha atual errada → 400 `INVALID_CURRENT_PASSWORD`. Grava o hash, revoga todas as famílias e abre uma nova, devolvendo `TokenResponse`.

**`POST /auth/signup`**: público, limite de 3 por hora por IP. Cria restaurante + ADMIN numa transação e devolve `LoginResponse` (mesmo formato do login). E-mail em uso → 409 `EMAIL_IN_USE`.

**`GET /tabs`**: `closedFrom`/`closedTo` filtram por `closedAt` (`closedFrom ≤ closedAt < closedTo`) e só valem com `status` `CLOSED` ou `CANCELED`; com `OPEN` → 400.

**`POST /tabs/:id/reopen`** (D14): em transação, trava a linha. `CLOSED` → `OPEN`, zera `closedAt`, `closedById` e os totais congelados, grava `reopenedAt`, `reopenedById`, `reopenReason`. Já `OPEN` → 200 com o estado atual (idempotente). `CANCELED` → 409 `TAB_NOT_CLOSED`. Número tomado por outra comanda aberta → 409 `TAB_NUMBER_IN_USE`.

**`GET /reports/sales`** (D15, D16):
- Dia operacional de uma comanda = data de `closedAt` no fuso do restaurante, menos 1 dia se a hora local for menor que `dayCutoffHour`.
- O período `from..to` cobre de `from` às `dayCutoffHour` até `to + 1` às `dayCutoffHour`, no fuso do restaurante (convertido para UTC na query).
- Só comandas `CLOSED`. Totais de comanda vêm das colunas congeladas. `byProduct`/`byEmployee` somam itens não cancelados dessas comandas (`quantity × unitPriceCents`); `productName` é o nome atual do produto.
- `to < from` ou período > 366 dias → 400 `INVALID_RANGE`.

**`GET /events`** (D17):
- `@Sse`; autenticação pelo guard global (header `Authorization`; o web usa `fetch` com stream, não `EventSource`).
- Envia só eventos do `restaurantId` do usuário, como `event: <type>` + `data: TabEvent`, e um comentário de heartbeat a cada 25 s.
- Os services de comanda emitem o evento **depois** do commit (`EventEmitter2`), nunca de dentro da transação; reenvio idempotente que não muda nada não emite.

## A.4 Códigos de erro novos

| code | HTTP | Quando |
|---|---|---|
| `CATEGORY_NOT_FOUND` | 404 | Categoria não existe no restaurante |
| `PRODUCT_NOT_FOUND` | 404 | Produto não existe no restaurante |
| `USER_NOT_FOUND` | 404 | Usuário não existe no restaurante |
| `CATEGORY_NAME_IN_USE` | 409 | Nome de categoria repetido |
| `DINING_TABLE_NUMBER_IN_USE` | 409 | Número de mesa repetido |
| `DINING_TABLE_HAS_OPEN_TABS` | 409 | Desativar mesa com comanda aberta |
| `EMAIL_IN_USE` | 409 | E-mail já cadastrado (criar usuário, signup) |
| `SELF_LOCKOUT` | 409 | Admin mudando o próprio papel/status ou a própria senha pela rota de admin |
| `TAB_NOT_CLOSED` | 409 | Reabrir comanda que não está fechada |
| `INVALID_CURRENT_PASSWORD` | 400 | Senha atual errada |
| `INVALID_RANGE` | 400 | Período do relatório inválido |

## A.5 Mudanças no banco (migration `add_admin_fields`)

- `restaurants.timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo'`.
- `restaurants.day_cutoff_hour INT NOT NULL DEFAULT 5`, com `CHECK (day_cutoff_hour BETWEEN 0 AND 11)` à mão.
- `tabs.reopened_at TIMESTAMP NULL`, `tabs.reopened_by_id UUID NULL` (FK `users`), `tabs.reopen_reason TEXT NULL`.
- Índice `categories (restaurant_id, lower(name))` único, à mão na migration, substituindo o único atual sensível a caixa.
- Índice `tabs (restaurant_id, status, closed_at)` para histórico e relatório.

---

# Parte B: tarefas

## Estrutura de arquivos

```
apps/api/src/
  restaurant/        + update (PATCH), schemas com timezone/dayCutoffHour
  categories/        categories.{module,controller,service,schemas}.ts (novo)
  products/          products.{module,controller,service,schemas}.ts (novo)
  dining-tables/     + create/update, includeInactive
  users/             + update, setPassword; sessions revogadas via auth/sessions.ts
  auth/              sessions.ts (revokeAllSessions, openSession), + signup, + me/password
  tabs/              tab-reopening no tab-closing.service.ts; filtros closedFrom/closedTo
  reports/           reports.{module,controller,service,schemas}.ts + business-day.ts (+ .spec)
  events/            events.{module,controller}.ts, tab-events.ts (tipos e emissão)
  maintenance/       refresh-token-cleanup.ts (cron)
apps/api/test/
  restaurant-admin, categories, products, dining-tables-admin, users-admin,
  auth-password, signup, tab-reopen, reports, events  (.e2e-spec.ts)
```

---

### Task 1: Fundação + `PATCH /restaurant` + CORS

**Files:** schema + migration `add_admin_fields` (A.5); `src/common/domain-error.ts` (códigos da A.4); `src/restaurant/*`; `src/main.ts` + `src/config/env.ts` (`WEB_ORIGINS`); `.env.example`; `test/restaurant-admin.e2e-spec.ts`.

**Interfaces:**
- Produces: os novos `ErrorCode`; `Restaurant` com `timezone` e `dayCutoffHour`; `RestaurantService.update(user, input)`; `env.WEB_ORIGINS: string[]`.

- [ ] **Step 1:** criar a branch `feat/admin-api` e commitar este plano (`docs: add admin API implementation plan`).
- [ ] **Step 2: Write the failing test** `test/restaurant-admin.e2e-spec.ts`:
  - `GET /restaurant` traz `timezone: 'America/Sao_Paulo'` e `dayCutoffHour: 5`.
  - `PATCH` de ADMIN muda nome, taxa (0..30), fuso e corte; GET reflete.
  - `400` para taxa 31, fuso `Lua/Base`, `dayCutoffHour` 12 e corpo vazio.
  - `403` para EMPLOYEE, sem alterar nada.
  - Mudar a taxa não altera totais de comanda já fechada.
  - CORS: `OPTIONS` com `Origin: http://localhost:3000` recebe `access-control-allow-origin`; origem desconhecida não recebe.
- [ ] **Step 3:** rodar e ver FAIL.
- [ ] **Step 4:** migration (`--create-only`, acrescentar CHECK e índices à mão, aplicar) e implementação. CORS com `app.enableCors({ origin: env.WEB_ORIGINS, credentials: false })` em `main.ts` **e** no `createTestApp` (extrair um `configureApp(app)` usado pelos dois).
- [ ] **Step 5:** rodar e ver PASS. Commit `feat(api): add restaurant settings, admin error codes and CORS`.

### Task 2: Categorias

**Files:** `src/categories/*`, `test/categories.e2e-spec.ts`, `src/app.module.ts`.

**Interfaces:** Produces `CategoriesService` (`list`, `create`, `update`, `remove`), `categorySchema` (`Category`).

- [ ] **Step 1: Write the failing test**:
  - Lista por `sortOrder`, nome, com `productCount` só de produtos ativos.
  - Cria sem `sortOrder` → vai para o fim (último + 1).
  - `409 CATEGORY_NAME_IN_USE` para `"bebidas"` quando existe `"Bebidas"`; renomear para o próprio nome passa.
  - `DELETE` → 204; os produtos dela aparecem com `categoryId: null` no `/catalog`.
  - `404 CATEGORY_NOT_FOUND` para categoria de B (GET via PATCH/DELETE); `403` para EMPLOYEE.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (P2002 no índice `lower(name)` → `CATEGORY_NAME_IN_USE`). **Step 4:** PASS. **Step 5:** commit `feat(api): manage categories`.

### Task 3: Produtos

**Files:** `src/products/*`, `test/products.e2e-spec.ts`, `src/app.module.ts`.

**Interfaces:** Produces `ProductsService` (`list`, `create`, `update`), `productSchema` (`Product`), `listProductsQuerySchema`.

- [ ] **Step 1: Write the failing test**:
  - Lista inclui inativos; filtros `active=false`, `categoryId`, `q=FIL` acha "Filé" (ignora maiúsculas; acentos não são normalizados).
  - Cria com e sem categoria; `404 CATEGORY_NOT_FOUND` com categoria de B.
  - `PATCH` muda preço: item já lançado mantém o preço antigo; `isActive=false` some do `/catalog`; `categoryId: null` tira da categoria.
  - `404 PRODUCT_NOT_FOUND` para produto de B; `403` para EMPLOYEE; `400` para `priceCents` negativo e corpo vazio.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. **Step 5:** commit `feat(api): manage products`.

### Task 4: Mesas (gestão)

**Files:** `src/dining-tables/*`, `test/dining-tables-admin.e2e-spec.ts`.

**Interfaces:** Produces `DiningTablesService.create/update`, `diningTableStatusSchema` com `isActive`.

- [ ] **Step 1: Write the failing test**:
  - `includeInactive=true` (ADMIN) mostra a mesa 9 com `isActive: false`; para EMPLOYEE o parâmetro é ignorado.
  - Cria mesa 10 → 201 com ocupação zerada; `409 DINING_TABLE_NUMBER_IN_USE` para a 1.
  - Renumera; desativa mesa livre; `409 DINING_TABLE_HAS_OPEN_TABS` com comanda aberta nela; reativa.
  - `404` para mesa de B; `403` para EMPLOYEE.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (checagem de comanda aberta e update na mesma transação). **Step 4:** PASS. **Step 5:** commit `feat(api): manage dining tables`.

### Task 5: Equipe e senhas

**Files:** `src/auth/sessions.ts`, `src/users/*`, `src/auth/auth.{controller,service,schemas}.ts`, `test/users-admin.e2e-spec.ts`, `test/auth-password.e2e-spec.ts`.

**Interfaces:**
- Produces: `revokeAllSessions(tx, userId): Promise<void>`; `AuthService.issueSession(userId)` (nova família + `TokenResponse`, reaproveitando o que o login usa); `UsersService.update`, `UsersService.setPassword`; `AuthService.changeOwnPassword`.

- [ ] **Step 1: Write the failing tests**:
  - `PATCH /users/:id`: muda nome e papel; desativar → o refresh token do usuário passa a dar 401 e o access token também (guard recarrega).
  - `409 SELF_LOCKOUT` ao mudar o próprio papel ou se desativar; `404 USER_NOT_FOUND` para usuário de B; `403` para EMPLOYEE.
  - `POST /users` com e-mail repetido → 409 com `code: EMAIL_IN_USE`.
  - `POST /users/:id/password`: 204; login com a senha nova funciona, a antiga não; sessões antigas dão 401; `409 SELF_LOCKOUT` no próprio id.
  - `PATCH /auth/me/password`: senha atual errada → 400 `INVALID_CURRENT_PASSWORD`; certa → 200 com tokens novos que funcionam, e o refresh token anterior dá 401.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. **Step 5:** commit `feat(api): manage team members and passwords`.

### Task 6: Cadastro de restaurante (signup) + limpeza de tokens

**Files:** `src/auth/*` (signup), `src/maintenance/*`, `test/signup.e2e-spec.ts`, `src/maintenance/refresh-token-cleanup.spec.ts`.

**Interfaces:** Produces `AuthService.signup(input): Promise<LoginResponse>`; `RefreshTokenCleanup.run(now = new Date()): Promise<number>` (quantos apagou), agendado com `@Cron('0 3 * * *')`.

- [ ] **Step 1: Write the failing tests**:
  - Signup cria restaurante (taxa 10, fuso padrão) e ADMIN; os tokens devolvidos funcionam em `GET /restaurant`; e-mail normalizado.
  - `409 EMAIL_IN_USE`; `400` para senha curta; 4ª tentativa na mesma hora do mesmo IP → 429.
  - Limpeza: apaga expirados e revogados há > 7 dias; mantém ativos e revogados recentes (chamando `run()` direto, num e2e com banco).
- [ ] **Step 2:** FAIL. **Step 3:** implementar (`@nestjs/schedule`; o cron não deve rodar nos testes). **Step 4:** PASS. **Step 5:** commit `feat(api): add restaurant signup and refresh token cleanup`.

### Task 7: Histórico por data + reabrir comanda

**Files:** `src/tabs/tabs.{service,schemas,controller}.ts`, `src/tabs/tab-closing.service.ts`, `src/tabs/tab-mapper.ts`, `test/tab-reopen.e2e-spec.ts`.

**Interfaces:**
- Consumes: `lockOpenTab` não serve (a comanda está fechada): criar `lockTab(tx, restaurantId, tabId)` que trava qualquer status (`SELECT ... FOR UPDATE`) e devolve o status.
- Produces: `TabClosingService.reopen(user, id, input)`; `TabDetail` com campos de reabertura.

- [ ] **Step 1: Write the failing test**:
  - `closedFrom`/`closedTo` filtram o histórico; com `status=OPEN` → 400.
  - Reabrir: `OPEN`, totais voltam a ser calculados ao vivo, `reopenedBy`/`reopenReason` preenchidos; lançar item e fechar de novo congela o total novo com a taxa atual.
  - Já aberta → 200 sem mudar nada; cancelada → 409 `TAB_NOT_CLOSED`; número tomado → 409 `TAB_NUMBER_IN_USE`; `403` para EMPLOYEE; `404` para comanda de B.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. **Step 5:** commit `feat(api): filter tab history by date and reopen closed tabs`.

### Task 8: Relatório de vendas

**Files:** `src/reports/business-day.ts` (+ `.spec.ts`), `src/reports/*`, `test/reports.e2e-spec.ts`.

**Interfaces:**
- Produces:
  - `businessDayOf(closedAt: Date, timezone: string, cutoffHour: number): string` ("YYYY-MM-DD").
  - `businessDayRange(from: string, to: string, timezone: string, cutoffHour: number): { start: Date; end: Date }` (UTC, `end` exclusivo).
  - `ReportsService.sales(user, query): Promise<SalesReport>`.

- [ ] **Step 1: Write the failing tests**:
  - `business-day.spec.ts`: `2026-12-10T04:30Z` (01:30 em São Paulo) com corte 5 → `2026-12-09`; `2026-12-10T09:00Z` → `2026-12-10`; corte 0 → meia-noite; `businessDayRange('2026-12-10','2026-12-10','America/Sao_Paulo',5)` → `2026-12-10T08:00Z .. 2026-12-11T08:00Z`.
  - `reports.e2e-spec.ts` com comandas fechadas via `testPrisma` (totais congelados): totais e ticket médio; `byDay` com todos os dias, inclusive zerados, e a comanda das 01:30 no dia anterior; item cancelado e comanda cancelada fora; `byProduct` ordenado; `byEmployee` por quem lançou + comandas fechadas; nada de B; `400 INVALID_RANGE`; `403` para EMPLOYEE.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (conversão de fuso com `Intl.DateTimeFormat`, sem dependência nova; agregação em SQL via Prisma `groupBy` ou `$queryRaw` tipado — escolher e justificar no relatório). **Step 4:** PASS. **Step 5:** commit `feat(api): add sales report`.

### Task 9: Tempo real (SSE)

**Files:** `src/events/*`, `src/tabs/*.service.ts` (emitir depois do commit), `test/events.e2e-spec.ts`.

**Interfaces:** Produces `TabEventsPublisher.publish(restaurantId, type, tabId)`; `GET /events`.

- [ ] **Step 1: Write the failing test** (cliente SSE no teste lendo o stream do servidor real, com timeout curto):
  - Abrir comanda, lançar, cancelar item, fechar, reabrir e cancelar comanda geram os eventos na ordem, com o `tabId`.
  - Ouvinte de B não recebe nada de A.
  - Operação que falha (409 `TAB_NOT_OPEN`, 422) e reenvio idempotente não geram evento.
  - Sem token → 401.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (`@nestjs/event-emitter`; `@Sse()` devolvendo `Observable` filtrado por restaurante; heartbeat 25 s). **Step 4:** PASS. **Step 5:** commit `feat(api): stream tab events over SSE`.

### Task 10: Contrato OpenAPI, seed, documentação e PR

**Files:** `test/openapi.e2e-spec.ts`, `prisma/seed.ts`, `README.md`, `CLAUDE.md`.

- [ ] **Step 1: Write the failing test**: todas as rotas da A.3 no contrato com bearer (menos `/auth/signup`); DTOs da A.3 como componentes; `GET /products`, `GET /reports/sales` e `GET /tabs` com seus parâmetros `in: query`; rotas ADMIN com resposta 403 documentada.
- [ ] **Step 2:** FAIL → completar decorators → PASS.
- [ ] **Step 3:** Seed: comandas fechadas de exemplo nos últimos 7 dias (para o relatório ter dados), idempotente.
- [ ] **Step 4:** Docs: `CLAUDE.md` (estado atual, D10–D21, roadmap: 5 feito → 6 Flutter → 7 Portal web; padrões novos: eventos depois do commit, `lockTab`, sessões) e `README.md` (`WEB_ORIGINS`, rotas novas, `GET /events`).
- [ ] **Step 5:** Verificação completa (build, lint, unit, e2e, tsc, audit) + smoke com o seed: login admin, criar produto, relatório da semana, ouvir `/events` enquanto o garçom lança um item.
- [ ] **Step 6:** Commit `docs: update roadmap and API docs for the admin routes`, push e PR.
