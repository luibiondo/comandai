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
| Mobile (garçom) | **Flutter** | decidido |
| Banco | **PostgreSQL 17** | proposto, não contestado |
| Auth | **JWT** (`@nestjs/jwt`) + guards próprios, papéis `ADMIN` / `EMPLOYEE` | decidido |
| Contrato da API | **OpenAPI** (`@nestjs/swagger`) gerado a partir de schemas **Zod** | decidido |

Propostas ainda não confirmadas (tratar como sugestão, validar antes de adotar):
- Web: MUI + TanStack Query.
- Mobile: Riverpod + `dio` com client gerado do OpenAPI.
- Tempo real: WebSocket (gateway do Nest) para o caixa ver pedidos entrando ao vivo.
- Gerar clients TS e Dart a partir do OpenAPI (`/docs/json`).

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
│   └── mobile/    # Flutter (fora do workspace npm; só README por enquanto)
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
  - `apps/mobile`: só README (Flutter ainda não gerado).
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
  - Access token: JWT HS256, payload só com `sub` (id do usuário), validade `ACCESS_TOKEN_EXPIRES_IN` (padrão 15m).
  - Refresh token: opaco (256 bits), guardado só como hash SHA-256 na tabela `refresh_tokens`, validade `REFRESH_TOKEN_EXPIRES_IN` (padrão 30d, renovada a cada troca). Cada login abre uma família (`familyId`) e cada troca gera um token novo (rotação).
  - Reapresentar um refresh token já trocado: até 30s depois do primeiro uso é tratado como retry de rede ou requisição paralela e devolve par novo (Wi-Fi ruim, princípio 3). Depois disso é tratado como vazamento e a família inteira é revogada. `logout` revoga a família.
  - Senha: scrypt do `node:crypto` (`src/auth/password.ts`), parâmetros gravados no hash. Login devolve a mesma mensagem para e-mail inexistente, senha errada ou usuário inativo.
  - Env validado com Zod na subida (`src/config/env.ts`): a API não sobe sem `DATABASE_URL` ou com `JWT_SECRET` < 32 caracteres.
  - Swagger UI em `/docs`, JSON em `/docs/json` (desligado em `NODE_ENV=production`). Schemas Zod com `.meta({ id })` viram componentes nomeados no OpenAPI.
  - Seed de desenvolvimento (`npm run db:seed`): restaurante exemplo, `admin@comandai.dev` / `garcom@comandai.dev` (senha `comandai123`), 10 mesas e cardápio.
  - Ainda não existe cadastro de restaurante (onboarding). Também falta editar/desativar usuário e limpar periodicamente os refresh tokens expirados/revogados.
  - No Prisma 7, `migrate dev` não roda mais o `generate`: o script `db:migrate` tem um hook `postdb:migrate` que gera o client.

## 7. Próximos passos (em ordem)

1. ~~Primeiro commit e push (`chore: estrutura inicial do monorepo`).~~ Feito.
2. ~~Configurar Prisma em `apps/api` e **modelar o banco**: restaurante, usuário, mesa, comanda, item da comanda, produto (e categoria).~~ Feito.
3. ~~Auth (JWT + papéis) e Swagger/OpenAPI.~~ Feito.
4. Gerar o projeto Flutter em `apps/mobile`.
5. Definir MVP: fluxo abrir comanda → lançar itens → fechar comanda; CRUD de produtos no admin.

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
