import type { Metadata } from "next";
import { HistoryPage } from "@/features/history/history-page";

export const metadata: Metadata = { title: "Histórico" };

export default function Page() {
  return <HistoryPage />;
}
