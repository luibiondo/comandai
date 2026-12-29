import { QueryClient } from "@tanstack/react-query";
import { SessionEndedError } from "@/session/session-store";
import { isBusinessRejection } from "./api-error";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // Tenta mesmo se o navegador disser que está sem rede: a API pode ser local.
        networkMode: "always",
        retry: (count, error) => count < 2 && !(error instanceof SessionEndedError) && !isBusinessRejection(error),
      },
      mutations: { networkMode: "always" },
    },
  });
}
