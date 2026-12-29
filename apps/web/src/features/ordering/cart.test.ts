import { addProduct, cartSubtotal, markUnavailable, normalize, removeLine, setNotes, setQuantity, toRequest, type CartLine } from "./cart";

const beer = { id: "p1", name: "Cerveja", priceCents: 1200, categoryId: null, description: null };
const dish = { id: "p2", name: "Prato", priceCents: 3200, categoryId: null, description: null };

test("produto repetido soma, menos quando a linha tem observação", () => {
  let c = addProduct(addProduct([], beer), beer);
  expect(c).toHaveLength(1);
  expect(c[0].quantity).toBe(2);
  c = addProduct(setNotes(c, c[0].id, "sem gelo"), beer);
  expect(c).toHaveLength(2);
  expect(c[0].id).not.toBe(c[1].id);
});
test("quantidade fica entre 1 e 99", () => {
  const c = addProduct([], beer);
  expect(setQuantity(c, c[0].id, 0)[0].quantity).toBe(1);
  expect(setQuantity(c, c[0].id, 100)[0].quantity).toBe(99);
  expect(addProduct(setQuantity(c, c[0].id, 99), beer).map((l) => l.quantity)).toEqual([99, 1]);
});
test("ids das linhas são estáveis no pedido e observação vazia não vai", () => {
  let c: CartLine[] = addProduct(addProduct([], beer), dish);
  c = setNotes(setNotes(c, c[0].id, "  "), c[1].id, " sem sal ");
  expect(toRequest(c)).toEqual({ items: [{ id: c[0].id, productId: "p1", quantity: 1 }, { id: c[1].id, productId: "p2", quantity: 1, notes: "sem sal" }] });
  expect(toRequest(c)).toEqual(toRequest(c));
  expect(c[0].id).toMatch(/-7[0-9a-f]{3}-/);
});
test("subtotal, remover e marcar indisponíveis", () => {
  let c = addProduct(addProduct(addProduct([], beer), beer), dish);
  expect(cartSubtotal(c)).toBe(5600);
  c = markUnavailable(c, ["p1"]);
  expect(c.map((l) => l.unavailable)).toEqual([true, false]);
  expect(removeLine(c, c[0].id).map((l) => l.product.id)).toEqual(["p2"]);
});
test("busca ignora acento e caixa", () => expect(normalize("Filé à Parmegiana")).toBe("file a parmegiana"));
