import { ApiError, NetworkError } from "./api-error";
import { createAuthFetch, unwrap } from "./api-client";

function setup() {
  const http = vi.fn<typeof fetch>();
  const session = {
    getAccessToken: vi.fn(async () => "velho"),
    renew: vi.fn(async () => "novo"),
  };
  return { http, session, authFetch: createAuthFetch(session, http) };
}
const auth = (r: unknown) => (r as Request).headers.get("authorization");

test("manda o Bearer", async () => {
  const { http, authFetch } = setup();
  http.mockResolvedValueOnce(Response.json({}));
  await authFetch(new Request("http://api.test/tabs"));
  expect(auth(http.mock.calls[0][0])).toBe("Bearer velho");
});

test("401: renova e repete uma vez com o mesmo corpo", async () => {
  const { http, session, authFetch } = setup();
  const bodies: string[] = [];
  http.mockImplementation(async (r) => {
    bodies.push(await (r as Request).text());
    return Response.json({}, { status: auth(r) === "Bearer novo" ? 200 : 401 });
  });
  const res = await authFetch(new Request("http://api.test/tabs", { method: "POST", body: '{"id":"1"}' }));
  expect(res.status).toBe(200);
  expect(session.renew).toHaveBeenCalledExactlyOnceWith("velho");
  expect(bodies).toEqual(['{"id":"1"}', '{"id":"1"}']);
});

test("segundo 401 não entra em laço", async () => {
  const { http, authFetch } = setup();
  http.mockImplementation(async () => Response.json({}, { status: 401 }));
  expect((await authFetch(new Request("http://api.test/x"))).status).toBe(401);
  expect(http).toHaveBeenCalledTimes(2);
});

test("sem resposta vira NetworkError; cancelamento continua cancelamento", async () => {
  const { http, authFetch } = setup();
  http.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await expect(authFetch(new Request("http://api.test/x"))).rejects.toBeInstanceOf(NetworkError);
  http.mockRejectedValueOnce(new DOMException("x", "AbortError"));
  await expect(authFetch(new Request("http://api.test/x"))).rejects.toMatchObject({ name: "AbortError" });
});

test("unwrap devolve o dado ou lança ApiError com code", async () => {
  await expect(unwrap(Promise.resolve({ data: { a: 1 }, response: new Response() }))).resolves.toEqual({ a: 1 });
  const response = new Response(null, { status: 409 });
  const failed = unwrap(Promise.resolve({ error: { code: "TAB_NOT_OPEN" }, response }));
  await expect(failed).rejects.toBeInstanceOf(ApiError);
  await expect(failed).rejects.toMatchObject({ status: 409, code: "TAB_NOT_OPEN" });
});
