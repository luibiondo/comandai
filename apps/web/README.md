# Portal web (admin)

Portal do caixa/dono em Next.js (App Router), MUI e TanStack Query. Só `ADMIN` entra.

```bash
npm run dev:api   # na raiz: API em http://localhost:3001
npm run dev:web   # na raiz: portal em http://localhost:3000
```

| Script (`npm run ... -w apps/web`) | O que faz |
|---|---|
| `test` | Testes unitários e de componente (Vitest) |
| `test:e2e` | Builda API e portal e roda o Playwright contra a API real, no banco `comandai_web_test` (**recriado do zero** a cada vez). Na primeira vez: `npx playwright install chromium` |
| `gen` / `gen:check` | Gera / confere os tipos de `apps/mobile/openapi/comandai.json` |

`SCREENSHOTS=/pasta npm run test:e2e -w apps/web` salva imagens das telas.

## Variáveis (em `apps/web/.env.local`; os padrões servem para desenvolvimento)

| Variável | Uso |
|---|---|
| `NEXT_PUBLIC_API_URL` | API vista pelo navegador. É gravada no **build** |
| `API_URL` | API vista pelo servidor do Next (login e renovação da sessão) |

Em produção, a API precisa de `WEB_ORIGINS` com o endereço do portal e de `TRUST_PROXY` com o número de proxies à frente dela; sem ele, os limites de login e cadastro contam todos os clientes como um IP só. Exponha o portal atrás de um proxy que anote o `X-Forwarded-For`.

## Como funciona

- **Sessão:** `/api/session/*` troca credenciais por tokens. O refresh token fica num cookie `httpOnly`; o access token, só em memória (`src/session/session-store.ts`). O navegador chama a API direto.
- **Tempo real:** `src/realtime` mantém `GET /events` aberto e, a cada evento ou reconexão, invalida as consultas. Fora do ar, consulta a cada 30 s.
- **Erros:** decididos pelo `code` (`src/lib/messages.ts`). Formulários usam `FormDialog`/`useFormSubmit`.
- **Reenvio:** abrir comanda e lançar itens guardam o corpo enviado quando a resposta se perde e só reenviam idêntico.
- **Datas:** sempre no fuso do restaurante (`src/lib/dates.ts`).
