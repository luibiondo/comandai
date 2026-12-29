import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/session/cookie";

const PUBLIC = ["/entrar", "/cadastro"];

/** Só um atalho para o login: quem protege os dados é a API, a cada requisição. */
export function proxy(request: NextRequest) {
  if (PUBLIC.includes(request.nextUrl.pathname) || request.cookies.get(SESSION_COOKIE)?.value) return NextResponse.next();
  return NextResponse.redirect(new URL("/entrar", request.url));
}

export const config = { matcher: ["/((?!api/|_next/|favicon.ico).*)"] };
