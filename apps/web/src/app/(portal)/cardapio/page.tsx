import type { Metadata } from "next";
import { MenuPage } from "@/features/menu/menu-page";

export const metadata: Metadata = { title: "Cardápio" };

export default function Page() {
  return <MenuPage />;
}
