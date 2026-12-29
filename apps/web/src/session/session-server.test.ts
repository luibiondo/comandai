// @vitest-environment node
import { changePassword, login, logout, refresh, signup } from "./session-server";

const TOKENS = { accessToken: "acc", refreshToken: "ref-novo", tokenType: "Bearer", expiresIn: 900 };
const ADMIN = { id: "u1", restaurantId: "r1", name: "Ana", email: "a@a.com", role: "ADMIN" };
const api = vi.fn<typeof fetch>();

const json = (status: number, body: unknown) => Response.json(body, { status });
function req(path: string, init: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  return new Request(`http://portal.test/api/session/${path}`, {
    method: "POST",
    body: JSON.stringify(init.body ?? {}),
    headers: {
      host: "portal.test",
      origin: "http://portal.test",
      ...(init.cookie ? { cookie: `outro=1; comandai_rt=${init.cookie}` } : {}),
      ...init.headers,
    },
  });
}
const sentBody = (call = 0) => JSON.parse(String(api.mock.calls[call][1]?.body));

beforeEach(() => {
  api.mockReset();
  vi.stubGlobal("fetch", api);
  vi.stubEnv("API_URL", "http://api.interna");
});
afterEach(() => vi.unstubAllGlobals());

test("login: refresh token só no cookie httpOnly, nunca no corpo", async () => {
  api.mockResolvedValueOnce(json(200, { ...TOKENS, user: ADMIN }));
  const res = await login(req("login", { body: { email: "a@a.com", password: "x" } }));
  const text = await res.text();
  expect(JSON.parse(text)).toEqual({ accessToken: "acc", expiresIn: 900, user: ADMIN });
  expect(text).not.toContain("ref-novo");
  const cookie = res.headers.get("set-cookie")!;
  expect(cookie).toContain("comandai_rt=ref-novo");
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Lax/i);
  expect(res.headers.get("cache-control")).toBe("no-store");
});

test("cookie é Secure em produção", async () => {
  vi.stubEnv("NODE_ENV", "production");
  api.mockResolvedValueOnce(json(200, { ...TOKENS, user: ADMIN }));
  expect((await login(req("login"))).headers.get("set-cookie")).toMatch(/Secure/i);
  vi.unstubAllEnvs();
});

test("login repassa o IP do cliente", async () => {
  api.mockResolvedValueOnce(json(200, { ...TOKENS, user: ADMIN }));
  await login(req("login", { headers: { "x-forwarded-for": "203.0.113.7" } }));
  expect(api.mock.calls[0][0]).toBe("http://api.interna/auth/login");
  expect(new Headers(api.mock.calls[0][1]?.headers).get("x-forwarded-for")).toBe("203.0.113.7");
});

test("garçom não entra: encerra a sessão na API e não grava cookie", async () => {
  api
    .mockResolvedValueOnce(json(200, { ...TOKENS, user: { ...ADMIN, role: "EMPLOYEE" } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  const res = await login(req("login"));
  expect(res.status).toBe(403);
  expect(await res.json()).toMatchObject({ code: "EMPLOYEE_NOT_ALLOWED" });
  expect(res.headers.get("set-cookie")).toBeNull();
  expect(api.mock.calls[1][0]).toBe("http://api.interna/auth/logout");
  expect(sentBody(1)).toEqual({ refreshToken: "ref-novo" });
});

test("erro da API passa com status e code", async () => {
  api.mockResolvedValueOnce(json(409, { code: "EMAIL_IN_USE", message: "x" }));
  const res = await signup(req("signup"));
  expect(res.status).toBe(409);
  expect(await res.json()).toMatchObject({ code: "EMAIL_IN_USE" });
});

test.each([
  ["login", login], ["signup", signup], ["refresh", refresh], ["logout", logout], ["password", changePassword],
] as const)("%s recusa Origin de outro site ou ausente", async (path, handler) => {
  const evil = req(path, { cookie: "ref", headers: { origin: "http://evil.test" } });
  expect((await handler(evil)).status).toBe(403);
  const none = req(path, { cookie: "ref" });
  none.headers.delete("origin");
  expect((await handler(none)).status).toBe(403);
  expect(api).not.toHaveBeenCalled();
});

test("refresh troca o cookie e devolve só o access token", async () => {
  api.mockResolvedValueOnce(json(200, TOKENS));
  const res = await refresh(req("refresh", { cookie: "ref-velho" }));
  expect(sentBody()).toEqual({ refreshToken: "ref-velho" });
  expect(await res.json()).toEqual({ accessToken: "acc", expiresIn: 900 });
  expect(res.headers.get("set-cookie")).toContain("comandai_rt=ref-novo");
});

test("refresh sem cookie: 401 sem chamar a API", async () => {
  expect((await refresh(req("refresh"))).status).toBe(401);
  expect(api).not.toHaveBeenCalled();
});

test("refresh recusado pela API apaga o cookie", async () => {
  api.mockResolvedValueOnce(json(401, {}));
  const res = await refresh(req("refresh", { cookie: "ref" }));
  expect(res.status).toBe(401);
  expect(res.headers.get("set-cookie")).toMatch(/comandai_rt=;.*Max-Age=0/i);
});

test.each([
  ["rede", () => api.mockRejectedValueOnce(new TypeError("fetch failed"))],
  ["500", () => api.mockResolvedValueOnce(json(500, {}))],
])("falha passageira no refresh (%s) mantém a sessão", async (_name, arrange) => {
  arrange();
  const res = await refresh(req("refresh", { cookie: "ref" }));
  expect(res.status).toBe(503);
  expect(res.headers.get("set-cookie")).toBeNull();
});

test("logout apaga o cookie mesmo com a API fora", async () => {
  api.mockRejectedValueOnce(new TypeError("fetch failed"));
  const res = await logout(req("logout", { cookie: "ref" }));
  expect(res.status).toBe(204);
  expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
});

test("trocar a senha usa o access token e guarda o refresh token novo", async () => {
  api.mockResolvedValueOnce(json(200, TOKENS));
  const res = await changePassword(
    req("password", { cookie: "ref", headers: { authorization: "Bearer acc-velho" }, body: { currentPassword: "a", newPassword: "b" } }),
  );
  expect(api.mock.calls[0][1]?.method).toBe("PATCH");
  expect(new Headers(api.mock.calls[0][1]?.headers).get("authorization")).toBe("Bearer acc-velho");
  expect(await res.json()).toEqual({ accessToken: "acc", expiresIn: 900 });
  expect(res.headers.get("set-cookie")).toContain("ref-novo");
});
