import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import type { TabDetail } from "@/api/types";
import { api, unwrap } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";
import { useFallbackInterval } from "@/realtime/realtime-provider";

export function useOpenTabs() {
  return useQuery({
    queryKey: ["tabs", "open"],
    queryFn: () => unwrap(api.GET("/tabs", { params: { query: { status: "OPEN" } } })),
    refetchInterval: useFallbackInterval(),
  });
}

export const tabKey = (id: string) => ["tabs", "detail", id];

export function useTab(id: string) {
  return useQuery({
    queryKey: tabKey(id),
    queryFn: () => unwrap(api.GET("/tabs/{id}", { params: { path: { id } } })),
    refetchInterval: useFallbackInterval(),
  });
}

export function useDiningTables() {
  return useQuery({ queryKey: ["dining-tables", "active"], queryFn: () => unwrap(api.GET("/dining-tables")) });
}

/** Roda uma ação que devolve a comanda. Se a API recusar, recarrega: a tela estava desatualizada. */
export function useTabAction() {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["tabs"] });
    void queryClient.invalidateQueries({ queryKey: ["dining-tables"] });
    void queryClient.invalidateQueries({ queryKey: ["sales"] });
  };
  return async (call: Parameters<typeof unwrap<TabDetail>>[0]): Promise<TabDetail> => {
    try {
      const tab = await unwrap(call);
      queryClient.setQueryData(tabKey(tab.id), tab);
      refresh();
      return tab;
    } catch (error) {
      if (error instanceof ApiError) refresh();
      throw error;
    }
  };
}

/** Hora atual, atualizada a cada 30 s, para "aberta há...". */
const subscribeClock = (tick: () => void) => {
  const timer = setInterval(tick, 30_000);
  return () => clearInterval(timer);
};
const clock = () => Math.floor(Date.now() / 30_000) * 30_000;
export const useNow = () => useSyncExternalStore(subscribeClock, clock, () => 0);
