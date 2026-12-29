import type { Schemas } from "@/api/types";
import { newId } from "@/lib/ids";

export type CatalogProduct = Schemas["CatalogProduct"];
export type CartLine = {
  /** Id do item na comanda, gerado uma vez: reenviar o pedido não duplica. */
  id: string;
  product: CatalogProduct;
  quantity: number;
  notes: string;
  unavailable: boolean;
};

export const MAX_QUANTITY = 99;

const update = (cart: CartLine[], id: string, change: Partial<CartLine>) =>
  cart.map((line) => (line.id === id ? { ...line, ...change } : line));

export function addProduct(cart: CartLine[], product: CatalogProduct): CartLine[] {
  const same = cart.find((line) => line.product.id === product.id && !line.notes.trim() && line.quantity < MAX_QUANTITY);
  if (same) return update(cart, same.id, { quantity: same.quantity + 1 });
  return [...cart, { id: newId(), product, quantity: 1, notes: "", unavailable: false }];
}

export const setQuantity = (cart: CartLine[], id: string, quantity: number) =>
  update(cart, id, { quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY) });

export const setNotes = (cart: CartLine[], id: string, notes: string) => update(cart, id, { notes });

export const removeLine = (cart: CartLine[], id: string) => cart.filter((line) => line.id !== id);

export const markUnavailable = (cart: CartLine[], productIds: string[]) =>
  cart.map((line) => ({ ...line, unavailable: productIds.includes(line.product.id) }));

/** Só uma prévia: o total de verdade vem da API. */
export const cartSubtotal = (cart: CartLine[]) =>
  cart.reduce((sum, line) => sum + line.quantity * line.product.priceCents, 0);

export function toRequest(cart: CartLine[]): Schemas["AddTabItemsRequest"] {
  return {
    items: cart.map(({ id, product, quantity, notes }) => ({
      id,
      productId: product.id,
      quantity,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    })),
  };
}

/** Para buscar sem depender de acento nem de caixa. */
export const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
