import { NetworkError } from "@/lib/api-error";
import { createSessionStore, SessionEndedError } from "./session-store";

const USER = { id: "u1", restaurantId: "r1", name: "Ana", email: "a@a.com", role: "ADMIN" as const };
const jwt = (sub: string, n = 0) => `h.${btoa(JSON.stringify({ sub, n })).replace(/=+$/, "")}.s`;
const ok = (accessToken: string) => Response.json({ accessToken, expiresIn: 900 });

function setup() {
  const http = vi.fn<typeof fetch>();
  const onUserChanged = vi.fn();
  return { http, onUserChanged, store: createSessionStore({ http, onUserChanged }) };
}
async function signedIn() {
  const s = setup();
  s.http.mockResolvedValueOnce(Response.json({ accessToken: jwt("u1"), expiresIn: 900, user: USER }));
  await s.store.login({ email: "a@a.com", password: "x" });
  return s;
}
afterEach(() => vi.useRealTimers());

test("login guarda usuário e token", async () => {
  const { store } = await signedIn();
  expect(store.getState()).toMatchObject({ status: "signedIn", user: USER });
  expect(await store.getAccessToken()).toBe(jwt("u1"));
});

test("chamadas simultâneas fazem um único refresh", async () => {
  const { store, http } = await signedIn();
  http.mockClear();
  http.mockResolvedValueOnce(ok(jwt("u1", 2)));
  const old = jwt("u1");
  const tokens = await Promise.all(Array.from({ length: 5 }, () => store.renew(old)));
  expect(new Set(tokens)).toEqual(new Set([jwt("u1", 2)]));
  expect(http).toHaveBeenCalledTimes(1);
  expect(await store.renew(old)).toBe(jwt("u1", 2));
  expect(http).toHaveBeenCalledTimes(1);
});

test("renova sozinho perto de expirar", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const { store, http } = await signedIn();
  vi.setSystemTime(Date.now() + 871_000);
  http.mockResolvedValueOnce(ok(jwt("u1", 3)));
  expect(await store.getAccessToken()).toBe(jwt("u1", 3));
});

test("sessão recusada: sai com aviso", async () => {
  const { store, http } = await signedIn();
  http.mockResolvedValueOnce(Response.json({}, { status: 401 }));
  await expect(store.renew(jwt("u1"))).rejects.toBeInstanceOf(SessionEndedError);
  expect(store.getState()).toMatchObject({ status: "signedOut", notice: "Sua sessão terminou. Entre de novo." });
});

test.each([
  ["rede", () => Promise.reject(new TypeError("x"))],
  ["503", () => Promise.resolve(Response.json({}, { status: 503 }))],
])("falha passageira (%s) não desloga", async (_n, reply) => {
  const { store, http } = await signedIn();
  http.mockImplementationOnce(reply);
  await expect(store.renew(jwt("u1"))).rejects.toBeInstanceOf(NetworkError);
  expect(store.getState().status).toBe("signedIn");
});

test("outra aba entrou com outro usuário: não mistura os dados", async () => {
  const { store, http, onUserChanged } = await signedIn();
  http.mockResolvedValueOnce(ok(jwt("u2")));
  await expect(store.renew(jwt("u1"))).rejects.toBeInstanceOf(SessionEndedError);
  expect(onUserChanged).toHaveBeenCalledOnce();
});

test("restore: renova e busca o usuário; sem sessão, sai sem aviso", async () => {
  const a = setup();
  a.http.mockResolvedValueOnce(ok(jwt("u1"))).mockResolvedValueOnce(Response.json(USER));
  await a.store.restore();
  expect(a.store.getState()).toMatchObject({ status: "signedIn", user: USER });

  const b = setup();
  b.http.mockResolvedValueOnce(Response.json({}, { status: 401 }));
  await b.store.restore();
  expect(b.store.getState()).toMatchObject({ status: "signedOut", notice: null });
});

test("restore sem rede fica em 'offline' e pode tentar de novo", async () => {
  const { store, http } = setup();
  http.mockRejectedValueOnce(new TypeError("x"));
  await store.restore();
  expect(store.getState().status).toBe("offline");
  http.mockResolvedValueOnce(ok(jwt("u1"))).mockResolvedValueOnce(Response.json(USER));
  await store.restore();
  expect(store.getState().status).toBe("signedIn");
});

test("restore de quem virou garçom encerra a sessão", async () => {
  const { store, http } = setup();
  http
    .mockResolvedValueOnce(ok(jwt("u1")))
    .mockResolvedValueOnce(Response.json({ ...USER, role: "EMPLOYEE" }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  await store.restore();
  expect(store.getState().status).toBe("signedOut");
  expect(store.getState().notice).toMatch(/app do garçom/);
  expect(http.mock.calls[2][0]).toBe("/api/session/logout");
});

test("logout sai na hora, mesmo sem rede", async () => {
  const { store, http } = await signedIn();
  http.mockRejectedValueOnce(new TypeError("x"));
  await store.logout();
  expect(store.getState()).toMatchObject({ status: "signedOut", notice: null });
});

test("refresh que termina depois do logout não ressuscita a sessão", async () => {
  const { store, http } = await signedIn();
  let release!: (r: Response) => void;
  http.mockReturnValueOnce(new Promise((r) => (release = r)));
  const pending = store.renew(jwt("u1"));
  http.mockResolvedValueOnce(new Response(null, { status: 204 }));
  const out = store.logout();
  release(ok(jwt("u1", 9)));
  await expect(pending).rejects.toBeInstanceOf(SessionEndedError);
  await out;
  expect(store.getState().status).toBe("signedOut");
});
