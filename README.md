# Comandaí

Controle de produtos e comandas para restaurantes: portal web para o caixa/dono (`ADMIN`) e app mobile para os garçons (`EMPLOYEE`).

## Stack

| Camada | Tecnologia |
|---|---|
| API | NestJS + TypeScript (Prisma em breve) |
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

Para alterar o banco, edite `apps/api/prisma/schema.prisma` e rode `npm run db:migrate -- --name <descricao>`.

> Gerenciador de pacotes: **npm** (workspaces). Não use pnpm nem yarn.

## Licença

MIT
