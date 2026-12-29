"use client";

import { useSyncExternalStore } from "react";
import { sessionStore, type SessionState } from "./session-store";

const LOADING: SessionState = { status: "loading", user: null, notice: null };

export function useSession(): SessionState {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getState, () => LOADING);
}

/** Usuário logado. Só use dentro do portal, que não aparece sem sessão. */
export function useCurrentUser() {
  const { user } = useSession();
  if (!user) throw new Error("useCurrentUser fora da sessão");
  return user;
}
