"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { authFetch } from "@/lib/api-client";
import { runTabEvents, type RealtimeStatus } from "./tab-events";

const RealtimeContext = createContext<RealtimeStatus>("connecting");

/** Tudo que muda quando uma comanda muda. */
const AFFECTED = [["tabs"], ["dining-tables"], ["sales"]];

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>("connecting");
  useEffect(() => {
    const abort = new AbortController();
    const reload = () => AFFECTED.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
    void runTabEvents({ fetcher: authFetch, signal: abort.signal, onConnected: reload, onEvent: reload, onStatus: setStatus });
    return () => abort.abort();
  }, [queryClient]);
  return <RealtimeContext value={status}>{children}</RealtimeContext>;
}

export const useRealtimeStatus = () => useContext(RealtimeContext);

/** Com o tempo real fora, consulta a cada 30 s (D37). */
export const useFallbackInterval = () => (useRealtimeStatus() === "offline" ? 30_000 : false);
