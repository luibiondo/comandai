# API do app do garçom: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar todas as rotas da API que o app do garçom precisa para operar um turno inteiro: ver o salão, consultar o cardápio, abrir comandas, lançar e cancelar itens, fechar e cancelar comandas.

**Architecture:** Um módulo Nest por recurso (`restaurant`, `catalog`, `dining-tables`, `tabs`) em `apps/api/src`, no padrão de `auth`/`users`: controller fino, service com Prisma e schemas Zod que validam a entrada e documentam a saída no OpenAPI. Regras de dinheiro e numeração ficam em funções puras testadas à parte. Toda escrita em comanda roda em transação e trava a linha da comanda antes de mexer nos itens.

**Tech Stack:** NestJS 12 (ESM), Prisma 7.10 + Postgres 17, Zod 4 (`StandardSchemaValidationPipe`), `@nestjs/swagger` 12, Vitest + Supertest.

**Spec:** Parte A deste documento (contrato das rotas e decisões D1 a D9) + `CLAUDE.md`.

## Global Constraints

- Branch `feat/app-api` a partir da `main`; PR para a `main` ao final. Commits em inglês, padrão convencional.
- Sempre `npm` (`npm run ... -w apps/api`). Prisma fixo em 7.10: nunca instalar com `@latest`.
- ESM: imports relativos terminam em `.js`. Client do Prisma importado de `../generated/prisma/client.js`.
- Mudança de schema: editar `apps/api/prisma/schema.prisma` e rodar `npm run db:migrate -- --name <nome>` (o hook já roda o `generate`).
- Toda rota nova exige login (guard global). Papéis: as rotas da fase 1 aceitam `ADMIN` e `EMPLOYEE`; restrições por papel dentro de uma rota ficam no service (D1 a D3).
- **Toda query filtra por `user.restaurantId` vindo do token.** Recurso de outro restaurante responde **404**, nunca 403.
- Entrada: `@Body({ schema })`, `@Query({ schema })`, `@Param('id', { schema: idParamSchema })`. Saída: `@Api*Response({ standardSchema })`. Todo schema exportado tem `.meta({ id: 'Nome' })`.
- Dinheiro sempre em centavos (`Int`). Datas em ISO 8601 (UTC). IDs são UUID v7.
- Mensagens de erro em pt-BR. Erros de regra de negócio usam `DomainError` com `code` estável (seção A.4).
- Nunca devolver `passwordHash`; usuários aparecem só como `UserRef` (`{ id, name }`).

## Review Focus

1. **Acesso entre restaurantes:** ID de comanda, item, mesa ou produto de outro restaurante, em qualquer rota, responde 404 (ou 422 `PRODUCT_UNAVAILABLE` no lançamento) e não altera nada. Teste em todas as tarefas de rota.
2. **Retry por Wi-Fi ruim:** repetir a mesma requisição (abrir comanda, lançar itens, cancelar item, fechar, cancelar comanda) não duplica nada e devolve o mesmo resultado. Testes nas Tarefas 4, 7, 8, 9 e 10.
3. **Concorrência no salão:** dois garçons abrindo a mesma comanda ao mesmo tempo resultam em um 201 e um 409. Itens lançados durante o fechamento nunca ficam fora do total congelado. Testes nas Tarefas 4 e 9.
4. **Cardápio desatualizado no celular:** produto desativado (ou inexistente) entre o download do cardápio e o pedido responde 422 `PRODUCT_UNAVAILABLE` com os `productIds` e não lança nenhum item do lote. Teste na Tarefa 7.
5. **Arredondamento da taxa de serviço:** subtotal ímpar arredonda meio centavo para cima (1005 × 10% = 101), itens cancelados não entram no total, e a taxa dispensada zera o valor. Teste na Tarefa 3.

---

# Parte A: contrato das rotas (fase 1, app)

## A.1 Decisões para validar

| # | Decisão | Recomendação | Alternativa |
|---|---|---|---|
| D1 | Quem fecha a comanda | `ADMIN` e `EMPLOYEE` (o garçom fecha no salão; `closedBy` registra quem) | Só `ADMIN` (caixa) |
| D2 | Cancelar item | `EMPLOYEE` até **5 min** depois do lançamento; depois disso, só `ADMIN`. Motivo obrigatório. | Qualquer um a qualquer momento, com motivo; ou só `ADMIN` |
| D3 | Cancelar comanda | `EMPLOYEE` só se não houver item ativo; `ADMIN` sempre. Motivo obrigatório. | Só `ADMIN` |
| D4 | Taxa de serviço | % por restaurante (padrão **10%**), aparece na pré-conta e pode ser dispensada no fechamento. Os totais ficam **congelados** na comanda ao fechar. | Deixar taxa para depois (totais só com subtotal) |
| D5 | Número da comanda | Opcional ao abrir. Sem número, o servidor usa o **menor número livre** entre as comandas abertas. | Sempre obrigatório |
| D6 | Offline/retry | O app pode mandar o próprio `id` (UUID v7) ao abrir comanda e ao lançar item; repetir a requisição não duplica. | Só ID gerado pelo servidor |
| D7 | Cancelamento parcial | Fora: cancela a linha inteira e relança a quantidade certa. | Cancelar parte da quantidade |
| D8 | Testes e2e | As rotas novas testam contra **Postgres real** (banco `comandai_test`), não com Prisma em memória. `npm run test:e2e` passa a exigir `npm run db:up`. | Manter o fake em memória |
| D9 | Fora da fase 1 | Tempo real (WebSocket), transferir item entre comandas, juntar comandas, status de cozinha/bar, dividir conta, pagamentos. | — |

## A.2 Convenções

- **Auth:** `Authorization: Bearer <accessToken>` em todas as rotas abaixo (já existe). 401 sem token ou com usuário inativo.
- **Erro padrão** (`ErrorResponse`): `{ statusCode: number, code?: ErrorCode, message: string | string[], error: string }`. Validação (400) mantém `message` como lista e não tem `code`.
- **Idempotência (D6):** reenviar `POST /tabs` ou `POST /tabs/:id/items` com os mesmos `id` devolve o recurso existente sem duplicar. `close`, `cancel` e cancelamento de item já aplicados devolvem 200 com o estado atual.
- **Paginação:** só no histórico (`status` ≠ `OPEN`), por cursor: `limit` (1 a 100, padrão 50) e `cursor` (o `id` do último item recebido). Resposta `{ items, nextCursor }`.
- **Cache do cardápio:** `GET /catalog` devolve `ETag`; o app reenvia `If-None-Match` e recebe 304 se nada mudou (o Express já faz isso).

## A.3 Rotas

| Método e rota | Uso no app | Request | Resposta |
|---|---|---|---|
| `GET /restaurant` | Cabeçalho, % da taxa | — | 200 `Restaurant` |
| `GET /catalog` | Cardápio para lançar itens | — | 200 `Catalog` (304 com `If-None-Match`) |
| `GET /dining-tables` | Mapa do salão | — | 200 `DiningTableStatus[]` |
| `GET /tabs` | Comandas abertas; histórico | query `ListTabsQuery` | 200 `TabPage` |
| `POST /tabs` | Abrir comanda | `OpenTabRequest` | 201 `TabDetail` |
| `GET /tabs/:id` | Ver comanda / pré-conta | — | 200 `TabDetail` |
| `PATCH /tabs/:id` | Trocar mesa, número ou nome do cliente | `UpdateTabRequest` | 200 `TabDetail` |
| `POST /tabs/:id/items` | Lançar pedido (lote) | `AddTabItemsRequest` | 201 `TabDetail` |
| `POST /tabs/:id/items/:itemId/cancel` | Cancelar item | `CancelRequest` | 200 `TabDetail` |
| `POST /tabs/:id/close` | Fechar comanda | `CloseTabRequest` | 200 `TabDetail` |
| `POST /tabs/:id/cancel` | Cancelar comanda | `CancelRequest` | 200 `TabDetail` |

Já existentes e usadas pelo app: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`.

### DTOs (cada um vira um schema Zod com `.meta({ id })` do mesmo nome)

```ts
// Compartilhados
UserRef         { id: uuid; name: string }
DiningTableRef  { id: uuid; number: int }
TabTotals       { subtotalCents: int; serviceFeeCents: int; totalCents: int }

// Restaurante e cardápio
Restaurant      { id: uuid; name: string; serviceFeePercent: int }          // 0..30
CatalogCategory { id: uuid; name: string; sortOrder: int }
CatalogProduct  { id: uuid; categoryId: uuid | null; name: string; description: string | null; priceCents: int }
Catalog         { categories: CatalogCategory[]; products: CatalogProduct[] } // só produtos ativos; categorias por sortOrder, nome; produtos por nome

// Mesas
DiningTableStatus { id: uuid; number: int; openTabCount: int; openSince: datetime | null; openSubtotalCents: int }
                  // só mesas ativas, por número; openSince = abertura mais antiga entre as comandas abertas da mesa

// Comandas: requests
ListTabsQuery   { status?: 'OPEN' | 'CLOSED' | 'CANCELED' (padrão OPEN); diningTableId?: uuid; number?: int ≥ 1;
                  limit?: int 1..100 (padrão 50); cursor?: uuid }
OpenTabRequest  { id?: uuid; number?: int 1..9999; diningTableId?: uuid; customerName?: string 1..80 (trim) }
UpdateTabRequest{ number?: int 1..9999; diningTableId?: uuid | null; customerName?: string 1..80 | null }   // ao menos 1 campo
NewTabItem      { id?: uuid; productId: uuid; quantity: int 1..99; notes?: string 1..140 (trim) }
AddTabItemsRequest { items: NewTabItem[] (1..50, ids sem repetição) }
CancelRequest   { reason: string 3..200 (trim) }
CloseTabRequest { includeServiceFee?: boolean (padrão true) }

// Comandas: respostas
TabItem    { id: uuid; productId: uuid; productName: string; quantity: int; unitPriceCents: int; totalCents: int;
             notes: string | null; createdAt: datetime; createdBy: UserRef;
             canceledAt: datetime | null; canceledBy: UserRef | null; cancelReason: string | null }
TabSummary { id: uuid; number: int; status: 'OPEN' | 'CLOSED' | 'CANCELED'; diningTable: DiningTableRef | null;
             customerName: string | null; openedAt: datetime; openedBy: UserRef; closedAt: datetime | null;
             activeItemCount: int; totals: TabTotals }
TabDetail  = TabSummary & { items: TabItem[] (por ordem de lançamento, inclui cancelados);
             closedBy: UserRef | null; cancelReason: string | null }
TabPage    { items: TabSummary[]; nextCursor: uuid | null }
```

### Detalhe por rota

**`GET /tabs`**
- `status=OPEN` (padrão): todas as comandas abertas, por `number` crescente, sem paginação (`nextCursor` sempre `null`).
- `CLOSED`/`CANCELED`: por `id` decrescente (UUID v7, ou seja, mais recentes primeiro), paginado por cursor.
- Filtros `diningTableId` e `number` combinam com `status`. Mesa de outro restaurante devolve lista vazia.

**`POST /tabs`**
- `id` já existente no mesmo restaurante: 201 com a comanda existente, sem alterar nada. `id` existente em outro restaurante: 409 `ID_CONFLICT`.
- Sem `number`: usa o menor inteiro ≥ 1 sem comanda aberta. Em corrida (violação do índice parcial), tenta de novo até 3 vezes.
- `number` em uso por comanda aberta: 409 `TAB_NUMBER_IN_USE`.
- `diningTableId` inexistente, inativa ou de outro restaurante: 404 `DINING_TABLE_NOT_FOUND`.

**`PATCH /tabs/:id`**
- Só comanda `OPEN` (senão 409 `TAB_NOT_OPEN`). `diningTableId: null` tira a comanda da mesa.
- Mesmas validações de número e mesa do `POST /tabs`.

**`POST /tabs/:id/items`**
- Tudo ou nada, em uma transação.
- `unitPriceCents` copiado de `product.priceCents` no momento do lançamento.
- Produto inexistente, inativo ou de outro restaurante: 422 `PRODUCT_UNAVAILABLE` com `productIds: uuid[]` (todos os problemáticos do lote), e nada é lançado.
- `id` de item já existente na mesma comanda: ignorado (retry). Existente em outra comanda: 409 `ID_CONFLICT`.
- Comanda não `OPEN`: 409 `TAB_NOT_OPEN`.

**`POST /tabs/:id/items/:itemId/cancel`**
- Item não encontrado na comanda: 404 `ITEM_NOT_FOUND`.
- Já cancelado: 200, sem mudar motivo nem autor.
- `EMPLOYEE` depois de 5 min do `createdAt`: 403 `CANCEL_WINDOW_EXPIRED` (D2).
- Comanda não `OPEN`: 409 `TAB_NOT_OPEN`.

**`POST /tabs/:id/close`**
- Sem item ativo: 409 `TAB_EMPTY` (o certo é cancelar a comanda).
- Grava `status=CLOSED`, `closedAt`, `closedById` e os totais congelados (`subtotalCents`, `serviceFeeCents` = 0 se `includeServiceFee=false`, `totalCents`).
- Já `CLOSED`: 200 com o estado atual. `CANCELED`: 409 `TAB_NOT_OPEN`.

**`POST /tabs/:id/cancel`**
- `EMPLOYEE` com item ativo na comanda: 403 `TAB_HAS_ITEMS` (D3).
- Grava `status=CANCELED`, `closedAt`, `closedById` e `cancelReason`.
- Já `CANCELED`: 200. `CLOSED`: 409 `TAB_NOT_OPEN`.

### Totais

- `subtotal` = Σ `quantity × unitPriceCents` dos itens **não cancelados**.
- `serviceFee` = `Math.round(subtotal × serviceFeePercent / 100)`.
- Por status:
  - `OPEN`: calculados na hora, com a taxa sugerida (é a pré-conta).
  - `CLOSED`: valores congelados na comanda.
  - `CANCELED`: tudo zero.

## A.4 Códigos de erro (`ErrorCode`)

| code | HTTP | Quando |
|---|---|---|
| `TAB_NOT_FOUND` | 404 | Comanda não existe no restaurante |
| `ITEM_NOT_FOUND` | 404 | Item não existe na comanda |
| `DINING_TABLE_NOT_FOUND` | 404 | Mesa inexistente, inativa ou de outro restaurante |
| `PRODUCT_UNAVAILABLE` | 422 | Produto inexistente ou inativo; corpo inclui `productIds` |
| `TAB_NUMBER_IN_USE` | 409 | Já há comanda aberta com esse número |
| `TAB_NOT_OPEN` | 409 | Operação exige comanda aberta |
| `TAB_EMPTY` | 409 | Fechar comanda sem item ativo |
| `ID_CONFLICT` | 409 | `id` enviado pelo cliente já pertence a outro recurso |
| `CANCEL_WINDOW_EXPIRED` | 403 | Garçom cancelando item com mais de 5 min |
| `TAB_HAS_ITEMS` | 403 | Garçom cancelando comanda com itens ativos |

## A.5 Mudanças no banco (uma migration: `add_tab_closing_fields`)

- `restaurants.service_fee_percent INT NOT NULL DEFAULT 10`, com `CHECK (service_fee_percent BETWEEN 0 AND 30)` adicionado à mão na migration.
- `tabs`: `cancel_reason TEXT NULL`, `subtotal_cents INT NULL`, `service_fee_cents INT NULL`, `total_cents INT NULL` (preenchidos ao fechar).
- `tab_items.cancel_reason TEXT NULL`.

---

# Parte B: tarefas

## Estrutura de arquivos

```
apps/api/src/
  common/domain-error.ts        DomainError, ErrorCode, errorResponseSchema
  common/schemas.ts             idParamSchema, userRefSchema, diningTableRefSchema
  restaurant/                   restaurant.{module,controller,service,schemas}.ts
  catalog/                      catalog.{module,controller,service,schemas}.ts
  dining-tables/                dining-tables.{module,controller,service,schemas}.ts
  tabs/tab-totals.ts (+ .spec)  subtotalCents, computeTotals
  tabs/tab-numbers.ts (+ .spec) lowestFreeNumber
  tabs/tab-lock.ts              lockOpenTab (trava a linha da comanda na transação)
  tabs/tab-mapper.ts            tabDetailInclude, toTabDetail, toTabSummary
  tabs/tabs.schemas.ts          todos os DTOs de comanda
  tabs/tabs.service.ts          open, list, findOne, update, close, cancel
  tabs/tab-items.service.ts     add, cancel
  tabs/tabs.controller.ts       todas as rotas /tabs
  tabs/tabs.module.ts
apps/api/test/
  support/global-setup.ts       cria comandai_test e roda migrate deploy
  support/db.ts                 testPrisma, resetDb, seedFixture
  support/app.ts                createTestApp, loginAs
  restaurant.e2e-spec.ts, catalog.e2e-spec.ts, dining-tables.e2e-spec.ts,
  tabs.e2e-spec.ts, tab-items.e2e-spec.ts, tab-closing.e2e-spec.ts
```

---

### Task 1: Fundação (erros, migration, e2e com Postgres) + `GET /restaurant`

**Files:**
- Modify: `apps/api/prisma/schema.prisma` (campos da seção A.5) + migration `add_tab_closing_fields` com o CHECK.
- Create: `src/common/domain-error.ts`, `src/common/schemas.ts`, `src/restaurant/*`.
- Create: `test/support/global-setup.ts`, `test/support/db.ts`, `test/support/app.ts`, `test/restaurant.e2e-spec.ts`.
- Modify: `vitest.config.e2e.ts` (`globalSetup`, `fileParallelism: false`, `env.DATABASE_URL` = `TEST_DATABASE_URL` ou `postgresql://comandai:comandai@localhost:5432/comandai_test?schema=public`), `src/app.module.ts`, `apps/api/package.json` (devDeps `pg`, `@types/pg`), `README.md` (e2e precisa de `npm run db:up`).

**Interfaces:**
- Produces:
  - `class DomainError extends HttpException`, com `constructor(status: HttpStatus, code: ErrorCode, message: string, details?: Record<string, unknown>)`. Corpo: `{ statusCode, code, message, error, ...details }`.
  - `type ErrorCode` com os códigos da A.4. `errorResponseSchema` (`ErrorResponse`).
  - `idParamSchema = z.uuid()`, `userRefSchema` (`UserRef`), `diningTableRefSchema` (`DiningTableRef`).
  - `seedFixture(): Promise<Fixture>`, `resetDb(): Promise<void>`, `testPrisma: PrismaClient`.
  - `createTestApp(): Promise<INestApplication>` (app real com Swagger), `loginAs(app, email): Promise<string>` (access token). `PASSWORD = 'senha-de-teste'`.
  - `Fixture`:
    - `a`: `id`, `admin`, `employee`, `tables` (números 1, 2, 3 ativas + 9 inativa), `categories` (`drinks` sortOrder 0, `food` sortOrder 1), `products`:
      - `coke` "Coca" 700 drinks
      - `steak` "Filé" 5800 food
      - `juice` "Suco" 500 sem categoria
      - `retired` "Antigo" 900 inativo
    - `b`: `id`, `admin`, `tables` (número 1), `products.coke` 700.
    - Usuários com `id` e `email`.

- [ ] **Step 1:** criar a branch `feat/app-api` e commitar este plano (`docs: add app API implementation plan`).
- [ ] **Step 2: Write the failing test** `test/restaurant.e2e-spec.ts`:
  - `devolve o restaurante do usuário com a taxa padrão`: employee de A → 200 `{ id: a.id, name, serviceFeePercent: 10 }`.
  - `cada restaurante vê só o seu`: admin de B → `id: b.id`.
  - `exige login`: sem token → 401.
- [ ] **Step 3:** `npm run test:e2e -w apps/api` → FAIL (setup e rota inexistentes).
- [ ] **Step 4:** Alterar o schema e rodar `npm run db:migrate -- --name add_tab_closing_fields --create-only`. Acrescentar o CHECK e aplicar com `npm run db:migrate`.
- [ ] **Step 5:** Implementar `DomainError`, os schemas comuns, o suporte de teste e o `RestaurantModule`.
  - `global-setup.ts`: conecta no banco `postgres`, faz `CREATE DATABASE comandai_test` se não existir e roda `prisma migrate deploy` com `DATABASE_URL` do teste.
  - `resetDb`: faz `TRUNCATE` de todas as tabelas de negócio e de `refresh_tokens`, com `CASCADE`.
- [ ] **Step 6:** `npm run test:e2e -w apps/api` → PASS, incluindo os testes de auth que já existiam.
- [ ] **Step 7:** Commit `feat(api): add domain errors, e2e database setup and GET /restaurant`.

### Task 2: `GET /catalog`

**Files:** Create `src/catalog/*`, `test/catalog.e2e-spec.ts`. Modify `src/app.module.ts`.

**Interfaces:** Produces `catalogSchema` (`Catalog`), `catalogCategorySchema`, `catalogProductSchema`.

- [ ] **Step 1: Write the failing test** `test/catalog.e2e-spec.ts`:
  - `lista só produtos ativos do restaurante`: os nomes dos produtos são `['Coca', 'Filé', 'Suco']`, ordenados por nome, sem `retired` e sem nada de B.
  - `ordena categorias por sortOrder`: `categories.map(c => c.id)` = `[drinks, food]`.
  - `produto sem categoria vem com categoryId null`: `juice.categoryId === null`.
  - `responde 304 com If-None-Match do ETag anterior`.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar `CatalogService.get(restaurantId: string): Promise<Catalog>` com duas queries (categorias e produtos ativos), mais o controller com `@ApiOkResponse({ standardSchema: catalogSchema })`.
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): add GET /catalog for the waiter app`.

### Task 3: Totais (funções puras) + `GET /dining-tables`

**Files:** Create `src/tabs/tab-totals.ts`, `src/tabs/tab-totals.spec.ts`, `src/dining-tables/*`, `test/dining-tables.e2e-spec.ts`. Modify `src/app.module.ts`.

**Interfaces:**
- Produces:
  - `type TabTotals = { subtotalCents: number; serviceFeeCents: number; totalCents: number }`.
  - `subtotalCents(items: { quantity: number; unitPriceCents: number; canceledAt: Date | null }[]): number`.
  - `computeTotals(subtotal: number, serviceFeePercent: number, includeServiceFee = true): TabTotals`.
  - `tabTotalsSchema` (`TabTotals`) em `tabs.schemas.ts`, que esta tarefa cria.

- [ ] **Step 1: Write the failing tests**:
  - `tab-totals.spec.ts`:
    - `subtotalCents` ignora itens com `canceledAt`: `[{2×700}, {1×5800 cancelado}]` → 1400.
    - `computeTotals(1005, 10)` → `{ 1005, 101, 1106 }`.
    - `computeTotals(1004, 10)` → taxa 100.
    - `computeTotals(1000, 0)` → taxa 0.
    - `computeTotals(1000, 10, false)` → taxa 0, total 1000.
  - `test/dining-tables.e2e-spec.ts`:
    - `lista mesas ativas por número com ocupação`: `[1, 2, 3]` (sem a 9). A mesa 1, com 2 comandas abertas criadas via `testPrisma` (itens 2×700 e 1×5800, mais 1 item cancelado), tem `openTabCount 2`, `openSubtotalCents 7200` e `openSince` igual à abertura mais antiga. A mesa 2 tem `0 / null / 0`.
    - `comanda fechada não conta como ocupação`.
    - `não mostra mesas de outro restaurante`.
- [ ] **Step 2:** rodar os dois testes e ver FAIL.
- [ ] **Step 3:** Implementar as funções e `DiningTablesService.listStatus(restaurantId): Promise<DiningTableStatus[]>`.
  - Uma query das mesas ativas e uma das comandas abertas com `diningTableId`, trazendo os itens (`quantity`, `unitPriceCents`, `canceledAt`).
  - Agregar em memória, porque só entram comandas abertas.
- [ ] **Step 4:** rodar os testes e ver PASS.
- [ ] **Step 5:** Commit `feat(api): add tab totals and GET /dining-tables with occupancy`.

### Task 4: Abrir comanda e ver detalhe (`POST /tabs`, `GET /tabs/:id`)

**Files:** Create `src/tabs/tab-numbers.ts` (+ `.spec.ts`), `src/tabs/tab-mapper.ts`, `src/tabs/tab-lock.ts`, `src/tabs/tabs.service.ts`, `src/tabs/tabs.controller.ts`, `src/tabs/tabs.module.ts`, `test/tabs.e2e-spec.ts`. Modify `src/tabs/tabs.schemas.ts`, `src/app.module.ts`.

**Interfaces:**
- Consumes: `computeTotals`, `subtotalCents` (Task 3); `DomainError`, `idParamSchema`, `userRefSchema`, `diningTableRefSchema` (Task 1).
- Produces:
  - `lowestFreeNumber(used: number[]): number`.
  - `tabDetailInclude` (include do Prisma para `TabDetail`).
  - `toTabDetail(tab, serviceFeePercent): TabDetail` e `toTabSummary(tab, serviceFeePercent): TabSummary`.
  - `lockOpenTab(tx: Prisma.TransactionClient, restaurantId: string, tabId: string): Promise<void>`:
    - faz `updateMany` em `{ id, restaurantId, status: 'OPEN' }`, o que trava a linha;
    - lança `TAB_NOT_FOUND` ou `TAB_NOT_OPEN`.
  - `TabsService.open(user: AuthUser, input: OpenTabRequest): Promise<TabDetail>` e `TabsService.findOne(user: AuthUser, id: string): Promise<TabDetail>`.
  - Schemas: `openTabRequestSchema`, `tabItemSchema`, `tabSummarySchema`, `tabDetailSchema`.

- [ ] **Step 1: Write the failing tests**:
  - `tab-numbers.spec.ts`:
    - `lowestFreeNumber([])` → 1;
    - `([1,2,4])` → 3;
    - `([2,3])` → 1;
    - `([1,2,3])` → 4.
  - `test/tabs.e2e-spec.ts`:
    - `abre comanda com número, mesa e cliente`: 201, `status 'OPEN'`, `openedBy.id = employee.id`, `totals` zerados, `items []`.
    - `sem número usa o menor livre`: com as abertas 1 e 2, a nova recebe 3. Com a 1 fechada, a próxima recebe 1.
    - `409 TAB_NUMBER_IN_USE` para número em uso. Número de comanda fechada pode ser reutilizado.
    - `404 DINING_TABLE_NOT_FOUND` para mesa inativa (9) e para mesa de B.
    - `retry com o mesmo id não duplica`: dois POSTs iguais → ambos 201, mesmo `id`, 1 linha no banco.
    - `duas aberturas simultâneas com o mesmo número`: `Promise.all` → status `[201, 409]` em qualquer ordem.
    - `GET /tabs/:id` devolve o detalhe; comanda de A pedida pelo admin de B → 404 `TAB_NOT_FOUND`; id inválido → 400.
- [ ] **Step 2:** rodar os testes e ver FAIL.
- [ ] **Step 3:** Implementar `open` e `findOne`. `open` roda em transação:
  - valida a mesa;
  - escolhe o número;
  - cria a comanda;
  - trata P2002 no índice parcial (`TAB_NUMBER_IN_USE`, ou retry se o número foi automático) e P2002 na PK (comanda existente do mesmo restaurante, ou `ID_CONFLICT`);
  - devolve `findOne`.
- [ ] **Step 4:** rodar os testes e ver PASS.
- [ ] **Step 5:** Commit `feat(api): open tabs and get tab details`.

### Task 5: Listar comandas (`GET /tabs`)

**Files:** Modify `src/tabs/tabs.service.ts`, `src/tabs/tabs.controller.ts`, `src/tabs/tabs.schemas.ts`. Test `test/tabs.e2e-spec.ts`.

**Interfaces:**
- Produces:
  - `TabsService.list(user: AuthUser, query: ListTabsQuery): Promise<TabPage>`.
  - Schemas: `listTabsQuerySchema` (com `z.coerce` nos números), `tabPageSchema`.

- [ ] **Step 1: Write the failing test** (bloco `GET /tabs`):
  - `padrão lista abertas por número, sem cursor`: números `[1, 3, 7]` e `nextCursor null`.
  - `filtra por diningTableId e por number`.
  - `histórico CLOSED pagina por cursor`: com 3 fechadas e `limit=2`, a página 1 traz 2 itens com `nextCursor`, a página 2 traz 1 item com `nextCursor null`, e não há repetição.
  - `não lista comandas de B`.
  - `400 para limit=0 e status inválido`.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar `list`.
  - `OPEN`: `orderBy number asc`.
  - Demais status: `orderBy id desc`, `take limit + 1`, com `where id < cursor`.
  - Mapear com `toTabSummary`.
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): list open tabs and paginated tab history`.

### Task 6: Alterar comanda (`PATCH /tabs/:id`)

**Files:** Modify `src/tabs/tabs.service.ts`, `src/tabs/tabs.controller.ts`, `src/tabs/tabs.schemas.ts`. Test `test/tabs.e2e-spec.ts`.

**Interfaces:**
- Consumes: `lockOpenTab`.
- Produces:
  - `TabsService.update(user: AuthUser, id: string, input: UpdateTabRequest): Promise<TabDetail>`.
  - `updateTabRequestSchema`, com `.refine` para ao menos 1 campo.

- [ ] **Step 1: Write the failing test** (bloco `PATCH /tabs/:id`):
  - `transfere de mesa e muda o nome do cliente`.
  - `diningTableId null tira da mesa`.
  - `409 TAB_NUMBER_IN_USE` ao trocar para número de outra aberta.
  - `409 TAB_NOT_OPEN` em comanda fechada.
  - `404` para mesa de B e para comanda de B.
  - `400 com corpo vazio`.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar `update` em transação: `lockOpenTab`, depois a validação da mesa, depois o update (com P2002 virando `TAB_NUMBER_IN_USE`).
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): update tab table, number and customer name`.

### Task 7: Lançar itens (`POST /tabs/:id/items`)

**Files:** Create `src/tabs/tab-items.service.ts`, `test/tab-items.e2e-spec.ts`. Modify `src/tabs/tabs.controller.ts`, `src/tabs/tabs.module.ts`, `src/tabs/tabs.schemas.ts`.

**Interfaces:**
- Consumes: `lockOpenTab`, `TabsService.findOne`.
- Produces:
  - `TabItemsService.add(user: AuthUser, tabId: string, input: AddTabItemsRequest): Promise<TabDetail>`.
  - `addTabItemsRequestSchema`, que recusa ids repetidos no lote.

- [ ] **Step 1: Write the failing test** `test/tab-items.e2e-spec.ts` (bloco `POST items`):
  - `lança lote com preço do momento`: 2× coke + 1× steak com nota → 201. `items[0].unitPriceCents 700`, `createdBy.id = employee.id`, `totals.subtotalCents 7200`, `serviceFeeCents 720`. Depois, mudar o preço da coke no banco não altera o item.
  - `422 PRODUCT_UNAVAILABLE` com `productIds [retired.id, b.products.coke.id]` e nenhum item criado.
  - `retry com os mesmos ids não duplica`: o mesmo POST duas vezes → 2 itens, não 4.
  - `409 ID_CONFLICT` com id de item de outra comanda.
  - `409 TAB_NOT_OPEN` em comanda fechada.
  - `404 TAB_NOT_FOUND` para comanda de B.
  - `400` para quantity 0, lote vazio e lote com 51 itens.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar `add` em transação:
  - `lockOpenTab`;
  - buscar os produtos do lote com `{ id in, restaurantId, isActive: true }` e montar a lista de ausentes;
  - buscar os ids de item já existentes (os da mesma comanda são ignorados; os de outra viram `ID_CONFLICT`);
  - `createMany` com os novos;
  - devolver `findOne`.
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): add items to tabs with price snapshot and idempotent retries`.

### Task 8: Cancelar item (`POST /tabs/:id/items/:itemId/cancel`)

**Files:** Modify `src/tabs/tab-items.service.ts`, `src/tabs/tabs.controller.ts`, `src/tabs/tabs.schemas.ts`. Test `test/tab-items.e2e-spec.ts`.

**Interfaces:**
- Produces:
  - `TabItemsService.cancel(user: AuthUser, tabId: string, itemId: string, input: CancelRequest): Promise<TabDetail>`.
  - `cancelRequestSchema` (`CancelRequest`).
  - `ITEM_CANCEL_WINDOW_MS = 5 * 60_000`.

- [ ] **Step 1: Write the failing test** (bloco `cancelar item`):
  - `garçom cancela item recente com motivo`: o item volta com `canceledAt`, `canceledBy.id`, `cancelReason`, e o subtotal cai.
  - `garçom recebe 403 CANCEL_WINDOW_EXPIRED depois de 5 min`: ajustar o `createdAt` via `testPrisma`. O `ADMIN` cancela o mesmo item com 200.
  - `cancelar de novo devolve 200 sem trocar motivo nem autor`.
  - `404 ITEM_NOT_FOUND` para item de outra comanda.
  - `409 TAB_NOT_OPEN` em comanda fechada.
  - `400 sem reason`.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar `cancel` em transação: `lockOpenTab`, buscar o item por `{ id: itemId, tabId }`, aplicar as regras D2 e fazer o update.
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): cancel tab items with a 5-minute window for employees`.

### Task 9: Fechar comanda (`POST /tabs/:id/close`)

**Files:** Modify `src/tabs/tabs.service.ts`, `src/tabs/tabs.controller.ts`, `src/tabs/tabs.schemas.ts`, `src/tabs/tab-mapper.ts` (totais congelados para `CLOSED`). Create `test/tab-closing.e2e-spec.ts`.

**Interfaces:**
- Produces:
  - `TabsService.close(user: AuthUser, id: string, input: CloseTabRequest): Promise<TabDetail>`.
  - `closeTabRequestSchema`.

- [ ] **Step 1: Write the failing test** (bloco `fechar`):
  - `fecha e congela os totais com taxa`: 2× coke → `status CLOSED`, `closedBy`, `totals { 1400, 140, 1540 }`. Depois, mudar `serviceFeePercent` do restaurante para 0 não altera os totais da comanda fechada.
  - `includeServiceFee false zera a taxa`.
  - `409 TAB_EMPTY` sem itens ativos (inclui o caso de todos os itens cancelados).
  - `fechar de novo devolve 200 com os mesmos totais`.
  - `409 TAB_NOT_OPEN` para comanda cancelada.
  - `404` para comanda de B.
  - `itens lançados em paralelo ao fechamento nunca ficam fora do total`. Repetir 5 vezes: `Promise.all([POST items, POST close])`. Depois, se o lançamento deu 201, o total congelado é igual à soma dos itens ativos no banco; se deu 409 `TAB_NOT_OPEN`, o item não existe.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar `close` em transação:
  - se a comanda já está `CLOSED`, devolver `findOne`;
  - `lockOpenTab`;
  - ler os itens ativos (`TAB_EMPTY` se não houver);
  - calcular `computeTotals` com o % do restaurante;
  - atualizar status, `closedAt`, `closedById` e os totais.
  - No mapper, `CLOSED` passa a ler os totais da comanda e `CANCELED` devolve zeros.
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): close tabs with frozen totals and optional service fee`.

### Task 10: Cancelar comanda (`POST /tabs/:id/cancel`)

**Files:** Modify `src/tabs/tabs.service.ts`, `src/tabs/tabs.controller.ts`. Test `test/tab-closing.e2e-spec.ts`.

**Interfaces:**
- Produces: `TabsService.cancel(user: AuthUser, id: string, input: CancelRequest): Promise<TabDetail>`.

- [ ] **Step 1: Write the failing test** (bloco `cancelar comanda`):
  - `garçom cancela comanda vazia com motivo`: `status CANCELED`, `cancelReason`, `closedBy`, totais zerados. O número fica livre para nova abertura.
  - `garçom recebe 403 TAB_HAS_ITEMS com item ativo`. O `ADMIN` cancela a mesma comanda com 200.
  - `cancelar de novo devolve 200`.
  - `409 TAB_NOT_OPEN` para comanda fechada.
  - `404` para comanda de B.
- [ ] **Step 2:** rodar o teste e ver FAIL.
- [ ] **Step 3:** Implementar em transação: se já `CANCELED`, devolver `findOne`; `lockOpenTab`; aplicar a regra D3; fazer o update.
- [ ] **Step 4:** rodar o teste e ver PASS.
- [ ] **Step 5:** Commit `feat(api): cancel tabs`.

### Task 11: Contrato OpenAPI, seed, documentação e PR

**Files:** Modify `test/auth.e2e-spec.ts` (bloco Swagger) ou create `test/openapi.e2e-spec.ts`; `prisma/seed.ts`; `README.md`; `CLAUDE.md`.

- [ ] **Step 1: Write the failing test** `test/openapi.e2e-spec.ts`:
  - `toda rota da fase 1 está no contrato com bearer`: as 11 rotas da tabela A.3 existem em `paths` com `security [{ bearer: [] }]`.
  - `os DTOs viram componentes nomeados`: `components.schemas` contém todos os nomes da A.3.
  - `erros de negócio documentados`: `POST /tabs/{id}/items` tem respostas 404, 409 e 422 com `$ref` para `ErrorResponse`.
- [ ] **Step 2:** rodar o teste e ver FAIL, depois completar os decorators `@Api*Response` que faltarem até passar.
- [ ] **Step 3:** Seed: mais 2 comandas abertas de exemplo (mesa 1 com itens; comanda 50 sem mesa), de forma idempotente.
- [ ] **Step 4:** Documentação:
  - `CLAUDE.md`:
    - novo roadmap: 4. API do app (este plano) → 5. API do web (Parte C) → 6. Flutter → 7. Portal web;
    - "Estado atual" e as decisões D1 a D9 aprovadas;
    - padrão `DomainError`.
  - `README.md`: e2e exige Postgres e lista das rotas.
- [ ] **Step 5:** Verificação completa:
  - `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e -w apps/api`, `npx tsc --noEmit -p apps/api/tsconfig.json`, `npm audit`;
  - smoke com `npm run dev:api` + seed: login do garçom, abrir comanda, lançar itens, cancelar item e fechar.
- [ ] **Step 6:** Commit `docs: update roadmap and API docs for the waiter app routes`, push e `gh pr create`.

---

# Parte C: inventário da fase 2 (web/admin), para o próximo plano

Só `ADMIN`, salvo indicação. Detalhar contratos num plano próprio depois da fase 1.

| Área | Rotas |
|---|---|
| Restaurante | `PATCH /restaurant` (nome, `serviceFeePercent`) |
| Categorias | `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` (produtos ficam sem categoria) |
| Produtos | `GET /products` (inclui inativos, busca por nome/categoria), `POST /products`, `PATCH /products/:id` (inclui `isActive`; sem delete) |
| Mesas | `GET /dining-tables?includeInactive=true`, `POST /dining-tables`, `PATCH /dining-tables/:id` (número, `isActive`) |
| Usuários | `PATCH /users/:id` (nome, papel, `isActive`; desativar revoga as sessões), `POST /users/:id/password` (admin define nova senha) |
| Conta própria | `PATCH /auth/me/password` (qualquer papel; revoga as outras sessões) |
| Comandas | `GET /tabs` com `from`/`to` no histórico, `POST /tabs/:id/reopen` |
| Relatórios | `GET /reports/sales?from&to` (total por dia, por produto, por garçom) |
| Tempo real | Gateway WebSocket: `tab.opened`, `tab.items_added`, `tab.item_canceled`, `tab.closed`, `tab.canceled` |
| Infra | CORS para o portal, job de limpeza de `refresh_tokens`, onboarding de restaurante (decidir modelo) |
