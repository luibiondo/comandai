import { screen, waitFor, within } from "@testing-library/react";
import { fail, fakeApi, renderApp, signIn } from "@/test/http";
import { CATALOG, RESTAURANT, tab } from "@/test/fixtures";
import { OrderPage } from "./order-page";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
beforeEach(async () => { push.mockReset(); await signIn(); });
afterEach(() => vi.unstubAllGlobals());

function open(items: object) {
  const api = fakeApi({ "GET /restaurant": RESTAURANT, "GET /catalog": CATALOG, "GET /tabs/t1": tab(), "POST /tabs/t1/items": items });
  return { api, ...renderApp(<OrderPage id="t1" />) };
}
const cart = () => within(screen.getByRole("region", { name: "Pedido" }));

test("busca sem acento; produto sem categoria aparece em Outros", async () => {
  const { user } = open({});
  expect(await screen.findByText("Outros")).toBeVisible();
  await user.type(screen.getByLabelText("Buscar no cardápio"), "file a");
  expect(screen.getByRole("button", { name: /Filé à parmegiana/ })).toBeVisible();
  expect(screen.queryByRole("button", { name: /Cerveja/ })).not.toBeInTheDocument();
});

test("envia o pedido e volta para a comanda", async () => {
  const { api, user } = open(tab());
  await user.click(await screen.findByRole("button", { name: /Cerveja/ }));
  await user.click(cart().getByRole("button", { name: "Mais um Cerveja" }));
  await user.type(cart().getByLabelText("Observação de Cerveja"), "gelada");
  expect(cart().getByText(/estimado/i).parentElement!.textContent!.replace(/\u00a0/g, " ")).toContain("R$ 24,00");
  await user.click(cart().getByRole("button", { name: "Enviar pedido" }));
  await waitFor(() => expect(push).toHaveBeenCalledWith("/comandas/t1"));
  expect(api.bodies("POST /tabs/t1/items")).toEqual([{ items: [{ id: expect.any(String), productId: "p1", quantity: 2, notes: "gelada" }] }]);
});

test("sem resposta: trava o carrinho e reenvia idêntico", async () => {
  const { api, user } = open(() => { throw new TypeError("Failed to fetch"); });
  await user.click(await screen.findByRole("button", { name: /Cerveja/ }));
  await user.click(cart().getByRole("button", { name: "Enviar pedido" }));
  expect(await cart().findByRole("alert")).toHaveTextContent("Sem conexão");
  expect(screen.getByRole("button", { name: /Filé/ })).toBeDisabled();
  expect(cart().getByRole("button", { name: "Mais um Cerveja" })).toBeDisabled();
  api.set("POST /tabs/t1/items", tab());
  await user.click(cart().getByRole("button", { name: "Tentar de novo" }));
  await waitFor(() => expect(push).toHaveBeenCalled());
  const [a, b] = api.bodies("POST /tabs/t1/items");
  expect(b).toEqual(a);
});

test("descartar libera um pedido novo", async () => {
  const { user } = open(fail(500));
  await user.click(await screen.findByRole("button", { name: /Cerveja/ }));
  await user.click(cart().getByRole("button", { name: "Enviar pedido" }));
  await user.click(await cart().findByRole("button", { name: "Descartar pedido" }));
  expect(screen.getByRole("button", { name: /Filé/ })).toBeEnabled();
  expect(cart().queryByText("Cerveja")).not.toBeInTheDocument();
});

test("produto indisponível: marca a linha, mantém o resto e só envia depois de remover", async () => {
  const { api, user } = open(fail(422, "PRODUCT_UNAVAILABLE", { productIds: ["p1"] }));
  await user.click(await screen.findByRole("button", { name: /Cerveja/ }));
  await user.click(screen.getByRole("button", { name: /Filé/ }));
  await user.click(cart().getByRole("button", { name: "Enviar pedido" }));
  expect(await cart().findByText("Indisponível")).toBeVisible();
  expect(cart().getByRole("button", { name: "Enviar pedido" })).toBeDisabled();
  expect(api.calls.filter((c) => c.key === "GET /catalog").length).toBeGreaterThan(1);
  api.set("POST /tabs/t1/items", tab());
  await user.click(cart().getByRole("button", { name: "Remover Cerveja" }));
  await user.click(cart().getByRole("button", { name: "Enviar pedido" }));
  await waitFor(() => expect(push).toHaveBeenCalled());
  expect(api.bodies("POST /tabs/t1/items")[1]).toEqual({ items: [{ id: expect.any(String), productId: "p2", quantity: 1 }] });
});
