import type { Metadata } from "next";
import { Suspense } from "react";
import { TabsBoardRoute } from "@/features/tabs/tabs-board-route";

export const metadata: Metadata = { title: "Comandas" };

export default function Page() {
  return (
    <Suspense>
      <TabsBoardRoute />
    </Suspense>
  );
}
