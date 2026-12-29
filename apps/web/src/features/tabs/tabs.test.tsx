import { screen, waitFor, within } from "@testing-library/react";
import { fail, fakeApi, renderApp, signIn } from "@/test/http";
import { item, RESTAURANT, tab, TABLES } from "@/test/fixtures";
import { TabPage } from "./tab-page";
import { TabsBoard } from "./tabs-board";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/comandas" }));
beforeEach(async () => { push.mockReset(); await signIn(); });
afterEach(() => vi.unstubAllGlobals());

const base = { "GET /restaurant": RESTAURANT, "GET /dining-tables": TABLES };
const text = (el: HTMLElement) => el.textContent!.replace(/\u00a0/g, " ");

describe("comandas abertas", () => {
  const list = { items: [tab(), tab({ id: "t2", number: 50, diningTable: null, customerName: null })], nextCursor: null };

  test("lista e busca por número", async () => {
    fakeApi({ ...base, "GET /tabs": list });
    const { user } = renderApp(<TabsBoard />);
    const card = await screen.findByRole("link", { name: /Comanda 7/ });
    expect(text(card)).toContain("R$ 26,40");
    expect(text(card)).toContain("Mesa 1");
    expect(card).toHaveAttribute("href", "/comandas/t1");
    await user.type(screen.getByLabelText("Número da comanda"), "50");
    expect(screen.queryByRole("link", { name: /Comanda 7/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Comanda 50/ })).toBeInTheDocument();
  });

  test("abre comanda e vai para o lançamento", async () => {
    const api = fakeApi({ ...base, "GET /tabs": list, "POST /tabs": tab({ id: "nova" }) });
    const { user } = renderApp(<TabsBoard />);
    await user.click(await screen.findByRole("button", { name: "Abrir comanda" }));
    await user.type(screen.getByLabelText("Nome do cliente (opcional)"), "Léo");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Abrir comanda" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/comandas/nova/lancar"));
    expect(api.bodies("POST /tabs")).toEqual([{ id: expect.stringMatching(/-7/), customerName: "Léo" }]);
  });

  test("abrir sem resposta: trava os campos e reenvia o mesmo pedido", async () => {
    const api = fakeApi({ ...base, "GET /tabs": list, "POST /tabs": () => { throw new TypeError("Failed to fetch"); } });
    const { user } = renderApp(<TabsBoard />);
    await user.click(await screen.findByRole("button", { name: "Abrir comanda" }));
    await user.type(screen.getByLabelText("Nome do cliente (opcional)"), "Léo");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Abrir comanda" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sem conexão");
    expect(screen.getByLabelText("Nome do cliente (opcional)")).toBeDisabled();
    api.set("POST /tabs", tab({ id: "nova" }));
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [first, second] = api.bodies("POST /tabs");
    expect(second).toEqual(first);
  });

  test("número em uso aparece no campo e deixa corrigir", async () => {
    fakeApi({ ...base, "GET /tabs": list, "POST /tabs": fail(409, "TAB_NUMBER_IN_USE") });
    const { user } = renderApp(<TabsBoard />);
    await user.click(await screen.findByRole("button", { name: "Abrir comanda" }));
    await user.type(screen.getByLabelText("Número (opcional)"), "7");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Abrir comanda" }));
    expect(await screen.findByText(/Já existe uma comanda aberta/)).toBeVisible();
    expect(screen.getByLabelText("Número (opcional)")).toBeEnabled();
  });
});

describe("comanda", () => {
  const open = (over = {}, routes = {}) => {
    const api = fakeApi({ ...base, "GET /tabs/t1": tab(over), ...routes });
    return { api, ...renderApp(<TabPage id="t1" />) };
  };

  test("mostra itens, cancelado com motivo, e totais", async () => {
    open({ items: [item(), item({ id: "i2", productName: "Pudim", canceledAt: "2026-03-10T12:10:00Z", cancelReason: "Erro", canceledBy: { id: "u1", name: "Ana Souza" } })] });
    expect(await screen.findByText(/Cancelado por Ana Souza: Erro/)).toBeVisible();
    expect(screen.getAllByRole("button", { name: /Cancelar item/ })).toHaveLength(1);
    expect(text(document.body)).toContain("R$ 26,40");
  });

  test("fecha sem a taxa", async () => {
    const { api, user } = open({}, { "POST /tabs/t1/close": tab({ status: "CLOSED" }) });
    await user.click(await screen.findByRole("button", { name: "Fechar conta" }));
    const dialog = screen.getByRole("dialog");
    expect(text(within(dialog).getByTestId("total"))).toBe("R$ 26,40");
    await user.click(within(dialog).getByRole("switch", { name: "Cobrar taxa de serviço" }));
    expect(text(within(dialog).getByTestId("total"))).toBe("R$ 24,00");
    await user.click(within(dialog).getByRole("button", { name: "Fechar conta" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.bodies("POST /tabs/t1/close")).toEqual([{ includeServiceFee: false }]);
  });

  test("fechada: só dá para reabrir, com motivo", async () => {
    const { api, user } = open({ status: "CLOSED", closedAt: "2026-03-10T14:00:00Z", closedBy: { id: "u1", name: "Ana Souza" } }, { "POST /tabs/t1/reopen": tab() });
    await user.click(await screen.findByRole("button", { name: "Reabrir" }));
    for (const name of ["Fechar conta", "Lançar itens", "Editar", /Cancelar/]) expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    const dialog = within(screen.getByRole("dialog"));
    await user.type(dialog.getByLabelText("Motivo"), "ab");
    await user.click(dialog.getByRole("button", { name: "Reabrir" }));
    expect(await screen.findByText("Use pelo menos 3 caracteres.")).toBeVisible();
    await user.type(dialog.getByLabelText("Motivo"), "c");
    await user.click(dialog.getByRole("button", { name: "Reabrir" }));
    await waitFor(() => expect(api.bodies("POST /tabs/t1/reopen")).toEqual([{ reason: "abc" }]));
  });

  test("cancelada não tem ações", async () => {
    open({ status: "CANCELED", cancelReason: "Desistiu" });
    expect(await screen.findByText(/Desistiu/)).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("editar manda só o que mudou, e campo vazio vira null", async () => {
    const { api, user } = open({}, { "PATCH /tabs/t1": tab({ customerName: null }) });
    await user.click(await screen.findByRole("button", { name: "Editar" }));
    await user.clear(screen.getByLabelText("Nome do cliente"));
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(api.bodies("PATCH /tabs/t1")).toEqual([{ customerName: null }]));
  });

  test("TAB_NOT_OPEN: explica e recarrega a comanda", async () => {
    const { api, user } = open({}, { "POST /tabs/t1/items/i1/cancel": fail(409, "TAB_NOT_OPEN") });
    await user.click(await screen.findByRole("button", { name: "Cancelar item Cerveja" }));
    await user.type(screen.getByLabelText("Motivo"), "erro");
    api.set("GET /tabs/t1", tab({ status: "CLOSED" }));
    await user.click(screen.getByRole("button", { name: "Cancelar item" }));
    expect(await screen.findByText("Esta comanda mudou de situação.")).toBeVisible();
    expect(await screen.findByText("Fechada")).toBeInTheDocument();
  });
});
