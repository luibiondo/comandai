import { screen, waitFor, within } from "@testing-library/react";
import { ADMIN, fail, fakeApi, renderApp, signIn, TOKEN } from "@/test/http";
import { LoginForm } from "./login-form";
import { PortalShell } from "./portal-shell";
import { SignupForm } from "./signup-form";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/comandas" }));
beforeEach(() => replace.mockReset());
afterEach(() => vi.unstubAllGlobals());

const session = { accessToken: TOKEN, expiresIn: 900, user: ADMIN };

test("login entra e vai para as comandas", async () => {
  const api = fakeApi({ "POST /api/session/login": session });
  const { user } = renderApp(<LoginForm />);
  await user.type(screen.getByLabelText("E-mail"), "ana@bar.test");
  await user.type(screen.getByLabelText("Senha"), " com espaço ");
  await user.click(screen.getByRole("button", { name: "Entrar" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/comandas"));
  expect(api.bodies("POST /api/session/login")).toEqual([{ email: "ana@bar.test", password: " com espaço " }]);
});

test.each([
  [401, undefined, "E-mail ou senha incorretos."],
  [403, "EMPLOYEE_NOT_ALLOWED", "Use o app do garçom"],
  [429, "TOO_MANY_REQUESTS", "Muitas tentativas"],
])("login recusado: %s %s", async (status, code, text) => {
  fakeApi({ "POST /api/session/login": fail(status, code) });
  const { user } = renderApp(<LoginForm />);
  await user.type(screen.getByLabelText("E-mail"), "ana@bar.test");
  await user.type(screen.getByLabelText("Senha"), "x");
  await user.click(screen.getByRole("button", { name: "Entrar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(text);
  expect(replace).not.toHaveBeenCalled();
});

test("cadastro valida a senha e mostra e-mail em uso no campo", async () => {
  const api = fakeApi({ "POST /api/session/signup": fail(409, "EMAIL_IN_USE") });
  const { user } = renderApp(<SignupForm />);
  await user.type(screen.getByLabelText("Nome do restaurante"), "Bar");
  await user.type(screen.getByLabelText("Seu nome"), "Ana");
  await user.type(screen.getByLabelText("E-mail"), "ana@bar.test");
  await user.type(screen.getByLabelText("Senha"), "curta");
  await user.click(screen.getByRole("button", { name: "Criar restaurante" }));
  expect(await screen.findByText("Use pelo menos 8 caracteres.")).toBeVisible();
  expect(api.calls).toHaveLength(0);
  await user.type(screen.getByLabelText("Senha"), "-agora-sim");
  await user.click(screen.getByRole("button", { name: "Criar restaurante" }));
  expect(await screen.findByText("Este e-mail já está em uso.")).toBeVisible();
});

test("portal mostra o conteúdo, e Sair volta ao login", async () => {
  fakeApi({ "GET /restaurant": { id: "r1", name: "Bar do Zé" }, "POST /api/session/logout": () => new Response(null, { status: 204 }) });
  await signIn();
  const { user } = renderApp(<PortalShell>conteúdo</PortalShell>);
  expect(await within(screen.getByRole("navigation")).findByText("Bar do Zé")).toBeInTheDocument();
  expect(screen.getByText("conteúdo")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Sair" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/entrar"));
  expect(screen.queryByText("conteúdo")).not.toBeInTheDocument();
});

test("API fora ao abrir: avisa e tenta de novo", async () => {
  const api = fakeApi({ "POST /api/session/refresh": fail(503), "GET /auth/me": ADMIN, "GET /restaurant": { id: "r1", name: "Bar" } });
  const { user } = renderApp(<PortalShell restoreOnMount>conteúdo</PortalShell>);
  await user.click(await screen.findByRole("button", { name: "Tentar de novo" }));
  api.set("POST /api/session/refresh", { accessToken: TOKEN, expiresIn: 900 });
  await user.click(await screen.findByRole("button", { name: "Tentar de novo" }));
  expect(await screen.findByText("conteúdo")).toBeVisible();
});
