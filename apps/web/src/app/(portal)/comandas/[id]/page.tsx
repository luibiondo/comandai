import type { Metadata } from "next";
import { Suspense } from "react";
import { TabPage } from "@/features/tabs/tab-page";

export const metadata: Metadata = { title: "Comanda" };

export default function Page({ params }: PageProps<"/comandas/[id]">) {
  return <Suspense>{params.then(({ id }) => <TabPage id={id} />)}</Suspense>;
}
