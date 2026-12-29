import { ThemeProvider } from "@mui/material/styles";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { theme } from "@/app/theme";
import { sessionStore } from "@/session/session-store";

export const ADMIN = { id: "u1", restaurantId: "r1", name: "Ana Souza", email: "ana@bar.test", role: "ADMIN" as const };
export const TOKEN = `h.${btoa(JSON.stringify({ sub: "u1" }))}.s`;

type Handler = (call: { body: unknown; url: URL }) => Response | Promise<Response>;

/** API falsa: responde por "MÉTODO /caminho" e guarda as chamadas. Rota sem resposta falha o teste. */
export function fakeApi(routes: Record<string, Handler | object>) {
  const calls: { key: string; body: unknown; url: URL }[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input instanceof Request ? input : new URL(String(input), "http://portal.test"), init);
    const url = new URL(request.url);
    const key = `${request.method} ${url.pathname}`;
    const text = await request.text();
    const body = text ? JSON.parse(text) : undefined;
    calls.push({ key, body, url });
    const route = routes[key];
    if (route === undefined) throw new Error(`Rota sem resposta no teste: ${key}`);
    return typeof route === "function" ? (route as Handler)({ body, url }) : Response.json(route);
  });
  return {
    calls,
    set: (key: string, route: Handler | object) => void (routes[key] = route),
    bodies: (key: string) => calls.filter((c) => c.key === key).map((c) => c.body),
  };
}

export const fail = (status: number, code?: string, extra?: object) => () =>
  Response.json({ statusCode: status, code, message: "texto da API", error: "x", ...extra }, { status });

export async function signIn() {
  const current = globalThis.fetch;
  vi.stubGlobal("fetch", async () => Response.json({ accessToken: TOKEN, expiresIn: 900, user: ADMIN }));
  await sessionStore.login({ email: "a", password: "b" });
  vi.stubGlobal("fetch", current);
}

export function renderApp(ui: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const user = userEvent.setup();
  const view = render(
    <ThemeProvider theme={theme}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </ThemeProvider>,
  );
  return { user, queryClient, ...view };
}
