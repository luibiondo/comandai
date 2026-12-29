/**
 * Lado servidor da sessão (D34): troca credenciais por tokens na API e guarda o
 * refresh token num cookie que o JavaScript da página não lê. O refresh token
 * nunca sai no corpo destas respostas.
 */
import type { Schemas } from "@/api/types";
import { SESSION_COOKIE } from "./cookie";

const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const apiUrl = () => process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const cookie = (value: string, maxAge: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` +
  (process.env.NODE_ENV === "production" ? "; Secure" : "");

function reply(status: number, body: unknown, setCookie?: string): Response {
  const headers = new Headers({ "cache-control": "no-store" });
  if (setCookie) headers.append("set-cookie", setCookie);
  return status === 204 ? new Response(null, { status, headers }) : Response.json(body, { status, headers });
}

const failure = (status: number, code?: string) => reply(status, { statusCode: status, code });

/** O navegador sempre manda `Origin` em POST; de outro site, é tentativa de CSRF. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return origin !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

function readCookie(request: Request): string | null {
  const pair = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return pair?.slice(SESSION_COOKIE.length + 1) || null;
}

/** Chama a API; `null` quando ela não respondeu. */
async function callApi(request: Request, method: string, path: string, body: string): Promise<Response | null> {
  const headers = new Headers({ "content-type": "application/json" });
  // A API limita tentativas por IP: sem isto, todos os clientes teriam o IP do Next (D43).
  for (const name of ["x-forwarded-for", "authorization"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    return await fetch(`${apiUrl()}${path}`, { method, headers, body, cache: "no-store" });
  } catch {
    return null;
  }
}

async function passError(response: Response | null): Promise<Response> {
  if (!response || response.status >= 500) return failure(503);
  return reply(response.status, await response.json().catch(() => ({})));
}

const revoke = (request: Request, refreshToken: string) =>
  callApi(request, "POST", "/auth/logout", JSON.stringify({ refreshToken }));

async function openSession(request: Request, path: string): Promise<Response> {
  if (!sameOrigin(request)) return failure(403);
  const response = await callApi(request, "POST", path, await request.text());
  if (!response?.ok) return passError(response);
  const { refreshToken, accessToken, expiresIn, user } = (await response.json()) as Schemas["LoginResponse"];
  if (user.role !== "ADMIN") {
    await revoke(request, refreshToken);
    return failure(403, "EMPLOYEE_NOT_ALLOWED");
  }
  return reply(200, { accessToken, expiresIn, user }, cookie(refreshToken, MAX_AGE_SECONDS));
}

export const login = (request: Request) => openSession(request, "/auth/login");
export const signup = (request: Request) => openSession(request, "/auth/signup");

export async function refresh(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return failure(403);
  const refreshToken = readCookie(request);
  if (!refreshToken) return failure(401);
  const response = await callApi(request, "POST", "/auth/refresh", JSON.stringify({ refreshToken }));
  if (response?.status === 401) return reply(401, { statusCode: 401 }, cookie("", 0));
  // Qualquer outra falha é passageira: a sessão continua valendo.
  if (!response?.ok) return failure(503);
  return tokens(response);
}

export async function logout(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return failure(403);
  const refreshToken = readCookie(request);
  if (refreshToken) await revoke(request, refreshToken);
  return reply(204, null, cookie("", 0));
}

export async function changePassword(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return failure(403);
  const response = await callApi(request, "PATCH", "/auth/me/password", await request.text());
  return response?.ok ? tokens(response) : passError(response);
}

async function tokens(response: Response): Promise<Response> {
  const { refreshToken, accessToken, expiresIn } = (await response.json()) as Schemas["TokenResponse"];
  return reply(200, { accessToken, expiresIn }, cookie(refreshToken, MAX_AGE_SECONDS));
}
