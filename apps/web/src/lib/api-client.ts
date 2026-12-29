import createClient from "openapi-fetch";
import type { paths } from "@/api/generated/schema";
import { sessionStore } from "@/session/session-store";
import { NetworkError, toApiError } from "./api-error";
import { API_URL } from "./config";

type Session = { getAccessToken(): Promise<string>; renew(used: string): Promise<string> };

/** `fetch` com Bearer: num 401, renova a sessão e repete a requisição uma única vez. */
export function createAuthFetch(session: Session, http: typeof fetch = (...args) => fetch(...args)) {
  const send = async (request: Request, token: string) => {
    request.headers.set("authorization", `Bearer ${token}`);
    try {
      return await http(request);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new NetworkError();
    }
  };
  return async (request: Request): Promise<Response> => {
    const retry = request.clone();
    const token = await session.getAccessToken();
    const response = await send(request, token);
    if (response.status !== 401) return response;
    return send(retry, await session.renew(token));
  };
}

export const authFetch = createAuthFetch(sessionStore);

export const api = createClient<paths>({ baseUrl: API_URL, fetch: authFetch });

/** Devolve o dado da resposta ou lança `ApiError`. */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok) throw toApiError(response.status, error);
  return data as T;
}
