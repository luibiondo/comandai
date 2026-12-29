import type { AuthUser, Schemas } from "@/api/types";
import { API_URL } from "@/lib/config";
import { NetworkError, toApiError } from "@/lib/api-error";

export type SessionState = {
  /** `offline`: não deu para confirmar a sessão ao abrir; dá para tentar de novo. */
  status: "loading" | "offline" | "signedOut" | "signedIn";
  user: AuthUser | null;
  /** Aviso para a tela de login. */
  notice: string | null;
};

export class SessionEndedError extends Error {
  constructor() {
    super("Sessão encerrada");
    this.name = "SessionEndedError";
  }
}

type TokenReply = { accessToken: string; expiresIn: number };
type Deps = { http?: typeof fetch; onUserChanged?: () => void };

const RENEW_BEFORE_MS = 30_000;
const ENDED = "Sua sessão terminou. Entre de novo.";
const EMPLOYEE = "O portal é só para administradores. Use o app do garçom.";

const base64Url = (text: string) => atob(text.replaceAll("-", "+").replaceAll("_", "/"));
const subjectOf = (jwt: string): string => JSON.parse(base64Url(jwt.split(".")[1])).sub;

/** Uma aba por vez renova a sessão, para não disputar o mesmo refresh token. */
function withTabLock<T>(run: () => Promise<T>): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks
    ? (navigator.locks.request("comandai-session", run) as Promise<T>)
    : run();
}

export function createSessionStore({
  http = (...args) => fetch(...args),
  onUserChanged = () => window.location.reload(),
}: Deps = {}) {
  let state: SessionState = { status: "loading", user: null, notice: null };
  let token: { value: string; expiresAt: number } | null = null;
  let renewing: Promise<string> | null = null;
  /** Muda a cada entrada ou saída: respostas de uma sessão anterior são descartadas. */
  let epoch = 0;
  const listeners = new Set<() => void>();

  function setState(next: SessionState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function end(notice: string | null) {
    epoch++;
    token = null;
    renewing = null;
    setState({ status: "signedOut", user: null, notice });
  }

  async function send(path: string, body?: unknown, headers?: HeadersInit): Promise<Response> {
    try {
      return await http(`/api/session/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body ?? {}),
      });
    } catch {
      throw new NetworkError();
    }
  }

  function storeToken({ accessToken, expiresIn }: TokenReply) {
    token = { value: accessToken, expiresAt: Date.now() + expiresIn * 1000 };
  }

  async function requestRenewal(): Promise<string> {
    const started = epoch;
    const response = await withTabLock(() => send("refresh"));
    if (epoch !== started) throw new SessionEndedError();
    if (response.status === 401) {
      end(state.user ? ENDED : null);
      throw new SessionEndedError();
    }
    if (!response.ok) throw new NetworkError();
    const reply = (await response.json()) as TokenReply;
    if (epoch !== started) throw new SessionEndedError();
    if (state.user && subjectOf(reply.accessToken) !== state.user.id) {
      // Outra aba entrou com outra conta: recarrega em vez de misturar os dados.
      end(null);
      onUserChanged();
      throw new SessionEndedError();
    }
    storeToken(reply);
    return reply.accessToken;
  }

  /** Troca o token `used`, que a API recusou. Chamadas simultâneas dividem a mesma troca. */
  function renew(used: string | null): Promise<string> {
    if (token && token.value !== used) return Promise.resolve(token.value);
    if (!renewing) {
      const current = requestRenewal().finally(() => {
        if (renewing === current) renewing = null;
      });
      renewing = current;
    }
    return renewing;
  }

  async function getAccessToken(): Promise<string> {
    if (state.status === "signedOut") throw new SessionEndedError();
    if (token && token.expiresAt - Date.now() > RENEW_BEFORE_MS) return token.value;
    return renew(token?.value ?? null);
  }

  async function open(path: "login" | "signup", body: unknown) {
    const response = await send(path, body);
    if (!response.ok) throw toApiError(response.status, await response.json().catch(() => null));
    const reply = (await response.json()) as TokenReply & { user: AuthUser };
    epoch++;
    renewing = null;
    storeToken(reply);
    setState({ status: "signedIn", user: reply.user, notice: null });
  }

  async function logout(notice: string | null = null) {
    end(notice);
    await send("logout").catch(() => undefined);
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getAccessToken,
    renew,
    login: (body: Schemas["LoginRequest"]) => open("login", body),
    signup: (body: Schemas["SignupRequest"]) => open("signup", body),
    logout: () => logout(),

    /** Ao abrir o portal: recupera a sessão do cookie. */
    async restore() {
      try {
        const accessToken = await renew(null);
        const response = await http(`${API_URL}/auth/me`, { headers: { authorization: `Bearer ${accessToken}` } });
        if (response.status === 401) return end(ENDED);
        if (!response.ok) throw new NetworkError();
        const user = (await response.json()) as AuthUser;
        if (user.role !== "ADMIN") return await logout(EMPLOYEE);
        setState({ status: "signedIn", user, notice: null });
      } catch (error) {
        if (!(error instanceof SessionEndedError)) setState({ status: "offline", user: null, notice: null });
      }
    },

    async changePassword(body: Schemas["ChangeOwnPasswordRequest"]) {
      let used = await getAccessToken();
      let response = await send("password", body, { authorization: `Bearer ${used}` });
      if (response.status === 401) {
        used = await renew(used);
        response = await send("password", body, { authorization: `Bearer ${used}` });
      }
      if (!response.ok) throw toApiError(response.status, await response.json().catch(() => null));
      storeToken((await response.json()) as TokenReply);
    },
  };
}

export const sessionStore = createSessionStore();
