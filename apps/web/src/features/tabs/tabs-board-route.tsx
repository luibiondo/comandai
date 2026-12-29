"use client";

import { useSearchParams } from "next/navigation";
import { TabsBoard } from "./tabs-board";

/** `?mesa=<id>` abre já filtrado por mesa. */
export function TabsBoardRoute() {
  return <TabsBoard initialTableId={useSearchParams().get("mesa") ?? ""} />;
}
