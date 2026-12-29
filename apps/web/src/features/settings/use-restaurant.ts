import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@/lib/api-client";

export function useRestaurant() {
  return useQuery({ queryKey: ["restaurant"], queryFn: () => unwrap(api.GET("/restaurant")), staleTime: 5 * 60_000 });
}
