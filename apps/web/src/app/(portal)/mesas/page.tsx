import type { Metadata } from "next";
import { TablesPage } from "@/features/tables/tables-page";

export const metadata: Metadata = { title: "Mesas" };

export default function Page() {
  return <TablesPage />;
}
