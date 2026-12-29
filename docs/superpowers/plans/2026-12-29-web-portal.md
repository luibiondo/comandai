# Portal web (Next.js): plano de implementação

> **Status: RASCUNHO.** As decisões D34 a D43 ainda não foram aprovadas. Nada deste plano deve ser executado antes disso.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Primeira versão do portal do caixa/dono (`ADMIN`) em `apps/web`: acompanhar e operar comandas ao vivo, consultar o histórico, cuidar de cardápio, mesas e equipe, ver vendas e configurar o restaurante.

**Architecture:** Next.js App Router. O navegador chama a API direto (CORS já liberado por `WEB_ORIGINS`) com o access token em memória. O Next só guarda a sessão: route handlers em `/api/session/*` trocam credenciais por tokens e mantêm o refresh token num cookie `httpOnly`. Dados com TanStack Query; o SSE só invalida consultas.

**Tech Stack:** Next.js 16, React 19, MUI 9, TanStack Query 5, `openapi-typescript` + `openapi-fetch`, Vitest + Testing Library, Playwright.

**Spec:** Parte A deste documento, `CLAUDE.md` e o contrato em `apps/mobile/openapi/comandai.json`.

## Global Constraints

- Branch `feat/web-portal` a partir da `main`; PR ao final. Commits em inglês, padrão convencional (`feat(web): ...`).
- Só `npm` (`npm install -w apps/web ...`).
- Ler `apps/web/AGENTS.md` e o guia relevante em `node_modules/next/dist/docs/` antes de usar uma API do Next. Nesta versão, `middleware` virou `proxy`.
- Textos em pt-BR. Dinheiro em centavos no código; formatação só na tela. Totais sempre vêm da API; a única conta local é a prévia "estimado" do carrinho.
- Erros decididos pelo `code` do `ErrorResponse`, nunca pelo texto.
- Datas de calendário (`YYYY-MM-DD`) valem no fuso do restaurante, não no do navegador.
- Refresh token nunca chega ao JavaScript do navegador. Access token nunca vai para `localStorage`, cookie legível ou log.
- Ids de comanda e item são UUID v7 gerados uma vez por intenção e reusados em todo reenvio.
- Código gerado não é editado à mão.

## Review Focus

1. **Duas abas renovando a sessão juntas:** esperado que as duas continuem logadas (a API aceita o token anterior por 30 s) e que o cookie termine com um token válido. Task 2.
2. **Sessão derrubada em uso** (senha redefinida, usuário desativado): esperado um único refresh, volta ao login com aviso e cache de dados apagado. Task 2.
3. **SSE cai** (token de 15 min expira, rede oscila, API reinicia): esperado reconectar com token novo e recarregar as comandas, pois os eventos perdidos não são reenviados. Task 4.
4. **Garçom e caixa mexem na mesma comanda:** esperado `TAB_NOT_OPEN` com mensagem clara e a tela atualizada. Task 5.
5. **Resposta perdida ao lançar itens:** esperado reenvio idêntico, sem duplicar. Task 6.
6. **Navegador em outro fuso:** "hoje" no histórico e no relatório é o dia do restaurante. Task 8.

---

# Parte A: decisões

## A.1 Decisões para validar

| # | Decisão | Recomendação | Alternativa |
|---|---|---|---|
| D34 | Sessão | Refresh token em cookie `httpOnly` + `SameSite=Lax` (`Secure` em produção), gravado pelo Next. Access token só em memória; o navegador chama a API direto. | `localStorage`: mais simples, mas exposto a script malicioso |
| D35 | Visual | **MUI** | Tailwind + shadcn/ui |
| D36 | Dados | **TanStack Query** + client gerado (`openapi-typescript`, `openapi-fetch`), do mesmo snapshot do app | Tipos à mão |
| D37 | Tempo real | SSE em `GET /events` por `fetch` com stream; o evento só invalida consultas. Consulta a cada 30 s apenas enquanto o SSE estiver fora. | Consulta a cada 15 s |
| D38 | Acesso | Só `ADMIN`. Garçom que tentar entrar vê "Use o app do garçom" e a sessão é encerrada. | Garçom também entra |
| D39 | Telas | Login e cadastro, comandas ao vivo, histórico e reabertura, cardápio, mesas, equipe, relatório e configurações | Começar por comandas e cardápio |
| D40 | Caixa | O portal também abre comanda e lança itens (balcão, retirada) | Só acompanha, cancela, fecha e reabre (remove a Task 6) |
| D41 | Testes | Vitest nos componentes e Playwright nos fluxos principais contra a API real, no CI | Só Vitest |
| D42 | Fora da fase | Pagamentos, dividir conta, estoque, impressão, exportação, "esqueci a senha", tema escuro | — |
| D43 | IP do cliente | Login e cadastro passam pelo Next, então a API veria o IP do Next para todos, e o limite de 3 cadastros/hora por IP valeria para todos juntos. Adicionar `TRUST_PROXY` à API (desligado por padrão) e o Next repassar `X-Forwarded-For`. | Navegador chama login/cadastro direto e entrega o refresh token ao Next: sem mudar a API, mas o token passa pelo JavaScript |

## A.2 Telas e rotas

| Tela | URL | Rotas da API |
|---|---|---|
| Login / cadastro | `/entrar`, `/cadastro` | `POST /auth/login`, `/auth/signup`, `/auth/refresh`, `/auth/logout` |
| Comandas ao vivo | `/comandas` | `GET /tabs`, `GET /dining-tables`, `GET /events` |
| Comanda | `/comandas/[id]` | `GET\|PATCH /tabs/:id`, `close`, `cancel`, `reopen`, `items/:itemId/cancel` |
| Lançar itens (D40) | `/comandas/[id]/lancar` | `POST /tabs`, `GET /catalog`, `POST /tabs/:id/items` |
| Histórico | `/historico` | `GET /tabs` com `status`, `number`, `closedFrom`, `closedTo`, `cursor` |
| Cardápio | `/cardapio` | `/categories`, `/products` |
| Mesas | `/mesas` | `/dining-tables` com `includeInactive` |
| Equipe | `/equipe` | `/users`, `/users/:id/password` |
| Relatório | `/relatorio` | `GET /reports/sales` |
| Configurações | `/configuracoes` | `PATCH /restaurant`, `PATCH /auth/me/password` |

## A.3 Mensagens por `code`

| code | Mensagem | Ação |
|---|---|---|
| `TAB_NOT_OPEN` / `TAB_NOT_CLOSED` | "Esta comanda mudou de situação." | Recarregar a comanda |
| `TAB_NUMBER_IN_USE` | "Já existe uma comanda aberta com esse número." | Erro no campo |
| `TAB_EMPTY` | "A comanda não tem itens. Cancele em vez de fechar." | — |
| `PRODUCT_UNAVAILABLE` | "Alguns produtos não estão mais disponíveis." | Marcar `productIds`, recarregar cardápio |
| `CATEGORY_NAME_IN_USE`, `DINING_TABLE_NUMBER_IN_USE`, `EMAIL_IN_USE` | "Já está em uso." | Erro no campo |
| `DINING_TABLE_HAS_OPEN_TABS` | "Feche ou troque de mesa as comandas abertas antes de desativar." | Link para as comandas da mesa |
| `SELF_LOCKOUT` | "Você não pode desativar nem rebaixar a si mesmo." | — |
| `LAST_ADMIN` | "O restaurante precisa de pelo menos um administrador ativo." | Recarregar a equipe |
| `INVALID_CURRENT_PASSWORD` | "Senha atual incorreta." | Erro no campo |
| `INVALID_RANGE` | "Período inválido." | Erro no campo |
| `*_NOT_FOUND` | "Não encontrado. A lista foi atualizada." | Recarregar |
| `TOO_MANY_REQUESTS` | "Muitas tentativas. Aguarde e tente de novo." | — |
| sem resposta | "Sem conexão. Tente de novo." | Botão "Tentar de novo" |

---

# Parte B: tarefas

Cada task começa pelos testes listados (vendo-os falhar), implementa e termina com `npm run lint`, `npm run build` e `npm test` verdes e um commit.

## Estrutura de arquivos

```
apps/web/src/
  proxy.ts                    # sem cookie de sessão: manda para /entrar
  app/
    layout.tsx, providers.tsx # tema MUI, pt-BR, QueryClient, sessão
    (public)/entrar, cadastro
    (portal)/layout.tsx       # menu; exige sessão ADMIN
    (portal)/comandas, historico, cardapio, mesas, equipe, relatorio, configuracoes
    api/session/{login,signup,refresh,logout,password}/route.ts
  api/generated/schema.d.ts   # gerado do snapshot
  lib/  api-client.ts, api-error.ts, messages.ts, money.ts, dates.ts, ids.ts
  session/  session-store.ts, session-server.ts
  realtime/ sse-parser.ts, use-tab-events.ts
apps/web/e2e/                 # Playwright
```

### Task 1: Base do portal

**Files:** `apps/web/package.json`, `app/layout.tsx`, `app/providers.tsx`, `api/generated/`, `lib/*`, Vitest.

- [ ] Instalar MUI (com `@mui/material-nextjs`), TanStack Query, `openapi-fetch`, `openapi-typescript`, Vitest e Testing Library.
- [ ] Script `web:gen` gera `schema.d.ts` de `apps/mobile/openapi/comandai.json`; o CI falha se estiver velho.
- [ ] Testes e código: `formatCents(8580)` → `R$ 85,80`; `parseMoney("12,50")` → `1250`, recusando negativo e mais de 2 casas; `toApiError` lê `code` e trata corpo fora do formato; toda entrada de A.3 tem mensagem.
- [ ] Variáveis: `NEXT_PUBLIC_API_URL` (navegador) e `API_URL` (servidor), no `.env.example`.
- [ ] Commit `feat(web): set up portal foundation`.

### Task 2: Sessão, login e cadastro

**Files:** `app/api/session/*`, `session/*`, `lib/api-client.ts`, `proxy.ts`, telas públicas; na API, `TRUST_PROXY` em `config/env.ts` e `configure-app.ts`.

**Interfaces:** os handlers devolvem `{ accessToken, expiresIn, user }` e **nunca** o refresh token. `sessionStore.getAccessToken()` renova quando falta menos de 30 s para expirar. `useSession()` dá `{ user, logout }`.

- [ ] API: teste e2e de que, com `TRUST_PROXY`, dois `X-Forwarded-For` diferentes têm limites separados e, sem ele, o cabeçalho é ignorado.
- [ ] Handlers: testes de que o refresh token só sai no `Set-Cookie`, de que `Origin` diferente do portal recebe 403 e de que 401 no refresh apaga o cookie. Erro de rede no refresh **não** apaga.
- [ ] Client: teste de que cinco 401 simultâneos geram um refresh, cada requisição é repetida uma vez e falha definitiva limpa o cache.
- [ ] Refresh entre abas protegido por `navigator.locks`, com teste.
- [ ] Login de `EMPLOYEE`: chama logout e mostra o aviso (D38). Troca da própria senha passa por `/api/session/password`, porque devolve tokens novos.
- [ ] Commits `feat(api): support trusted proxy` e `feat(web): add session, login and signup`.

### Task 3: Estrutura do portal e configurações

- [ ] Layout com menu lateral (gaveta em telas estreitas), nome do restaurante, usuário e "Sair". Destino após login: `/comandas`.
- [ ] Configurações: nome, taxa (0 a 30%), fuso (lista `Intl.supportedValuesOf`), hora de corte (0 a 11) e troca de senha. Testar limites e envio só do que mudou.
- [ ] Commit `feat(web): add portal shell and settings`.

### Task 4: Comandas ao vivo

- [ ] `sse-parser`: testes com evento partido entre pedaços, comentário de heartbeat, vários eventos num pedaço e `\r\n`.
- [ ] `useTabEvents`: reconexão com espera crescente (1 s até 30 s) e token novo; ao reconectar, invalida todas as comandas; sem heartbeat por 60 s, reconecta. Testes com relógio falso.
- [ ] Tela: comandas abertas com número, mesa, cliente, tempo aberta e total; filtro por mesa e busca por número; aviso discreto quando o tempo real estiver fora.
- [ ] Commit `feat(web): add live tabs board`.

### Task 5: Comanda

- [ ] Itens (cancelados riscados, com motivo), totais, quem abriu, fechou e reabriu.
- [ ] Ações: trocar mesa, número ou cliente; cancelar item e comanda com motivo; fechar com ou sem taxa; reabrir com motivo. Os botões seguem o status.
- [ ] `PATCH` diferencia campo ausente de `null` (limpar), com teste.
- [ ] Teste: `TAB_NOT_OPEN` recarrega a comanda; diálogo não fecha enquanto salva.
- [ ] Commit `feat(web): add tab detail and actions`.

### Task 6: Abrir comanda e lançar itens (só se D40)

- [ ] Abrir com número, mesa e cliente opcionais.
- [ ] Lançar: cardápio por categoria, busca sem acento, carrinho com quantidade e observação, prévia "estimado".
- [ ] Teste: falha ambígua trava o carrinho; "Tentar de novo" envia corpo idêntico; "Descartar pedido" libera.
- [ ] Teste: `PRODUCT_UNAVAILABLE` marca as linhas e preserva o resto.
- [ ] Commit `feat(web): open tabs and add items`.

### Task 7: Cardápio, mesas e equipe

- [ ] Cardápio: categorias (criar, editar, ordenar, excluir avisando que os produtos ficam sem categoria) e produtos (criar, editar, ativar/desativar, filtros).
- [ ] Mesas: criar, editar, ativar/desativar, com tratamento de `DINING_TABLE_HAS_OPEN_TABS`.
- [ ] Equipe: criar, editar, mudar papel, desativar e definir senha, avisando que a pessoa será desconectada. Esconder em si mesmo o que daria `SELF_LOCKOUT`.
- [ ] Testes de formulário para cada erro de campo de A.3.
- [ ] Commits `feat(web): manage menu`, `feat(web): manage tables`, `feat(web): manage team`.

### Task 8: Histórico e relatório

- [ ] `dates.ts`: "hoje" operacional com fuso e hora de corte. Testes às 04:59 e 05:00 e com navegador em outro fuso.
- [ ] Histórico: fechadas e canceladas, período, número, "Carregar mais" por cursor, link para a comanda.
- [ ] Relatório: atalhos (hoje, ontem, 7 dias, mês), totais, gráfico por dia, tabelas por produto e garçom. A taxa de serviço aparece só no total (D16).
- [ ] Commit `feat(web): add history and sales report`.

### Task 9: Testes de ponta a ponta, CI e documentação

- [ ] Playwright contra a API real com banco próprio (`comandai_web_test`, migrado e com seed): login; fluxo de comanda até fechar e reabrir; comanda aberta pela API aparecendo ao vivo; criar produto; relatório.
- [ ] Job `Portal e2e` no `ci.yml`, incluído no `needs` do `CI ok`, com relatório salvo em caso de falha.
- [ ] Atualizar `README.md` e `CLAUDE.md` (decisões, padrões do web, estado atual).
- [ ] Rodar tudo, conferir as telas em 1366 px e 390 px e abrir o PR.
