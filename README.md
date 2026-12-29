# Comandaí

Controle de produtos e comandas para restaurantes: portal web para o caixa/dono (`ADMIN`) e app mobile para os garçons (`EMPLOYEE`).

## Stack

| Camada | Tecnologia |
|---|---|
| API | NestJS + TypeScript + Prisma |
| Web (admin) | Next.js (App Router) + TypeScript |
| Mobile (garçom) | Flutter |
| Banco | PostgreSQL 17 |

## Estrutura

```
apps/
  api/       NestJS (porta 3001)
  web/       Next.js (porta 3000)
  mobile/    Flutter (fora do workspace npm)
packages/    código compartilhado
```

## Rodando localmente

Requisitos: Node 22+ (`nvm use`), npm, Docker.

```bash
npm install          # instala todos os workspaces
cp .env.example .env # ajuste os valores
npm run db:up        # sobe o Postgres 17
npm run db:migrate   # aplica as migrations do Prisma
npm run db:seed      # dados de exemplo (restaurante, usuários, mesas e cardápio)
npm run dev:api      # http://localhost:3001 (Swagger em /docs)
npm run dev:web      # http://localhost:3000
```

Logins criados pelo seed (senha `comandai123`, só para desenvolvimento):

| E-mail | Papel |
|---|---|
| `admin@comandai.dev` | `ADMIN` |
| `garcom@comandai.dev` | `EMPLOYEE` |

Os testes e2e (`npm run test:e2e -w apps/api`) usam Postgres de verdade: rode `npm run db:up` antes. O banco `comandai_test` é criado e migrado sozinho (ou defina `TEST_DATABASE_URL`). Não rode duas execuções e2e ao mesmo tempo: elas compartilham o banco de teste.

Outros scripts: `npm run build`, `npm run lint`, `npm test`, `npm run db:studio`, `npm run db:down`.

CI (`.github/workflows/ci.yml`, em todo PR e push na `main`): lint, build e testes da API e do web, e2e da API com Postgres e, no app, client gerado em dia, `analyze`, testes e APK de release; no portal, Playwright. O check `CI ok` resume tudo.

Portal web: `npm run test:e2e -w apps/web` roda o Playwright contra a API real (detalhes em `apps/web/README.md`); `npm run web:gen` regenera os tipos da API quando o contrato muda.

App mobile (Flutter 3.50.3 instalado no WSL em `~/development/flutter`, na frente do `PATH`; detalhes em `apps/mobile/README.md`):

| Script | O que faz |
|---|---|
| `npm run mobile:gen` | `pub get` + geração do client OpenAPI e do código (`swagger_parser` + `build_runner`) |
| `npm run mobile:test` | `flutter test` |
| `npm run mobile:analyze` | `flutter analyze` |
| `npm run openapi:export -w apps/api` | Atualiza `apps/mobile/openapi/comandai.json` (exige Node ≥ 22.6); rode antes do `mobile:gen` quando a API mudar o contrato |

### API

- Swagger UI em http://localhost:3001/docs e contrato OpenAPI em http://localhost:3001/docs/json (desligados com `NODE_ENV=production`).
- Login: `POST /auth/login` devolve `accessToken` (15 min) e `refreshToken` (30 dias). Envie `Authorization: Bearer <accessToken>` nas demais rotas.
- Quando o access token expirar, `POST /auth/refresh` com o `refreshToken` devolve um par novo, e o refresh token antigo deixa de valer (rotação). Faça um refresh por vez e guarde sempre o último token recebido.
- `POST /auth/logout` com o `refreshToken` encerra a sessão.

Rotas do app do garçom (todas exigem `Authorization: Bearer`; detalhes e schemas no Swagger):

| Rota | Uso |
|---|---|
| `GET /restaurant` | Nome e % da taxa de serviço |
| `GET /catalog` | Cardápio (categorias e produtos ativos) |
| `GET /dining-tables` | Mesas com comandas abertas |
| `GET /tabs` | Comandas abertas ou histórico (paginado) |
| `POST /tabs` | Abrir comanda |
| `GET /tabs/:id` | Ver comanda / pré-conta |
| `PATCH /tabs/:id` | Trocar mesa, número ou nome do cliente |
| `POST /tabs/:id/items` | Lançar itens (lote, idempotente por `id` UUID v7) |
| `POST /tabs/:id/items/:itemId/cancel` | Cancelar item (garçom: até 5 min) |
| `POST /tabs/:id/close` | Fechar comanda |
| `POST /tabs/:id/cancel` | Cancelar comanda |

Rotas do portal web (apenas `ADMIN`, salvo onde indicado):

| Rota | Uso |
|---|---|
| `POST /auth/signup` | Público: cria restaurante e primeiro admin (3 por hora por IP) |
| `PATCH /restaurant` | Nome, taxa de serviço, fuso e hora de corte do dia |
| `GET\|POST /categories`, `PATCH\|DELETE /categories/:id` | Categorias do cardápio |
| `GET\|POST /products`, `PATCH /products/:id` | Produtos (desativam, não são excluídos) |
| `POST /dining-tables`, `PATCH /dining-tables/:id` | Mesas (`GET` aceita `includeInactive`) |
| `PATCH /users/:id`, `POST /users/:id/password` | Equipe: editar, desativar e redefinir senha |
| `PATCH /auth/me/password` | Todos: trocar a própria senha |
| `GET /tabs?status=CLOSED&closedFrom=&closedTo=` | Histórico por período de fechamento (todos) |
| `POST /tabs/:id/reopen` | Reabrir comanda fechada (com motivo) |
| `GET /reports/sales?from=&to=` | Vendas por dia, produto e garçom (datas `YYYY-MM-DD` no fuso do restaurante) |
| `GET /events` | Todos: eventos de comanda em tempo real (SSE) |

`WEB_ORIGINS` (no `.env`) lista as origens do portal liberadas no CORS, separadas por vírgula (padrão `http://localhost:3000`).

`GET /events` é um stream SSE autenticado por `Authorization: Bearer`. Como `EventSource` não envia cabeçalhos, o portal deve usar `fetch` com leitura do stream. Cada evento (`tab.opened`, `tab.updated`, `tab.items_added`, `tab.item_canceled`, `tab.closed`, `tab.canceled`, `tab.reopened`) traz só `{ type, tabId, at }`: busque o detalhe em `GET /tabs/:id`. Há um comentário de heartbeat a cada 25 s. O servidor encerra o stream quando o access token expira, então o cliente deve reconectar com um token novo. Os eventos ficam em memória, então rode uma única instância da API por enquanto.

Para alterar o banco, edite `apps/api/prisma/schema.prisma` e rode `npm run db:migrate -- --name <descricao>`.

> Gerenciador de pacotes: **npm** (workspaces). Não use pnpm nem yarn.

## Licença

MIT
