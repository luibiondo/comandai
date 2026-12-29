import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderPage } from "@/features/ordering/order-page";

export const metadata: Metadata = { title: "Lançar itens" };

export default function Page({ params }: PageProps<"/comandas/[id]/lancar">) {
  return <Suspense>{params.then(({ id }) => <OrderPage id={id} />)}</Suspense>;
}
