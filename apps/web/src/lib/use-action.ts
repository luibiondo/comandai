import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { unwrap } from "./api-client";
import { ApiError } from "./api-error";

/** Roda uma escrita e recarrega as listas afetadas, também quando a API recusa (a tela estava velha). */
export function useAction(...keys: string[]) {
  const queryClient = useQueryClient();
  return async <T,>(call: Parameters<typeof unwrap<T>>[0]): Promise<T> => {
    const refresh = () => keys.forEach((key) => void queryClient.invalidateQueries({ queryKey: [key] }));
    try {
      const result = await unwrap(call);
      refresh();
      return result;
    } catch (error) {
      if (error instanceof ApiError) refresh();
      throw error;
    }
  };
}

/** Ação de um clique na linha: uma por vez, com o último erro para mostrar na tela. */
export function useRowAction() {
  const [state, setState] = useState<{ busyId: string | null; failedId: string | null; error: unknown }>({ busyId: null, failedId: null, error: null });
  async function run(id: string, action: () => Promise<unknown>) {
    if (state.busyId) return;
    setState({ busyId: id, failedId: null, error: null });
    try {
      await action();
      setState({ busyId: null, failedId: null, error: null });
    } catch (error) {
      setState({ busyId: null, failedId: id, error });
    }
  }
  return { ...state, run };
}
