import { screen, waitFor, within } from "@testing-library/react";
import { ADMIN, fail, fakeApi, renderApp, signIn } from "@/test/http";
import { RESTAURANT, tab, TABLES } from "@/test/fixtures";
import { HistoryPage } from "./history/history-page";
import { MenuPage } from "./menu/menu-page";
import { ReportPage } from "./report/report-page";
import { TablesPage } from "./tables/tables-page";
import { TeamPage } from "./team/team-page";

beforeEach(signIn);
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const dialog = () => within(screen.getByRole("dialog"));
const row = async (name: RegExp) => within(await screen.findByRole("row", { name }));

describe("cardápio", () => {
  const categories = [{ id: "c1", name: "Bebidas", sortOrder: 0, productCount: 1 }, { id: "c2", name: "Pratos", sortOrder: 1, productCount: 0 }];
  const beer = { id: "p1", categoryId: "c1", name: "Cerveja", description: null, priceCents: 1200, isActive: true, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" };
  const routes = () => ({ "GET /categories": categories, "GET /products": [beer, { ...beer, id: "p2", name: "Pudim", categoryId: null, isActive: false }] });

  test("cria produto com preço em centavos", async () => {
    const api = fakeApi({ ...routes(), "POST /products": () => Response.json(beer, { status: 201 }) });
    const { user } = renderApp(<MenuPage />);
    await user.click(await screen.findByRole("button", { name: "Novo produto" }));
    await user.type(dialog().getByLabelText("Nome"), "Suco");
    await user.type(dialog().getByLabelText("Preço (R$)"), "abc");
    await user.click(dialog().getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText(/Informe um preço/)).toBeVisible();
    await user.clear(dialog().getByLabelText("Preço (R$)"));
    await user.type(dialog().getByLabelText("Preço (R$)"), "10,50");
    await user.click(dialog().getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(api.bodies("POST /products")).toEqual([{ name: "Suco", priceCents: 1050 }]));
  });

  test("filtra por nome e situação, e desativa", async () => {
    const api = fakeApi({ ...routes(), "PATCH /products/p1": { ...beer, isActive: false } });
    const { user } = renderApp(<MenuPage />);
    await screen.findByRole("row", { name: /Cerveja/ });
    expect(screen.queryByRole("row", { name: /Pudim/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: "Mostrar desativados" }));
    expect(screen.getByRole("row", { name: /Pudim/ })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Buscar produto"), "CERV");
    expect(screen.queryByRole("row", { name: /Pudim/ })).not.toBeInTheDocument();
    await user.click((await row(/Cerveja/)).getByRole("button", { name: "Desativar" }));
    await waitFor(() => expect(api.bodies("PATCH /products/p1")).toEqual([{ isActive: false }]));
  });

  test("excluir categoria avisa que os produtos ficam sem categoria", async () => {
    const api = fakeApi({ ...routes(), "DELETE /categories/c1": () => new Response(null, { status: 204 }) });
    const { user } = renderApp(<MenuPage />);
    await user.click(await screen.findByRole("button", { name: "Excluir Bebidas" }));
    expect(dialog().getByText(/1 produto ficará sem categoria/)).toBeVisible();
    await user.click(dialog().getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(api.calls.some((c) => c.key === "DELETE /categories/c1")).toBe(true));
  });

  test("nome de categoria repetido aparece no campo", async () => {
    fakeApi({ ...routes(), "POST /categories": fail(409, "CATEGORY_NAME_IN_USE") });
    const { user } = renderApp(<MenuPage />);
    await user.click(await screen.findByRole("button", { name: "Nova categoria" }));
    await user.type(dialog().getByLabelText("Nome"), "Bebidas");
    await user.click(dialog().getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Já existe uma categoria com esse nome.")).toBeVisible();
    expect(dialog().getByLabelText("Nome")).toBeInvalid();
  });
});

describe("mesas", () => {
  test("pede também as inativas; com comanda aberta, explica e leva às comandas", async () => {
    const api = fakeApi({ "GET /dining-tables": TABLES, "PATCH /dining-tables/m1": fail(409, "DINING_TABLE_HAS_OPEN_TABS") });
    const { user } = renderApp(<TablesPage />);
    await user.click((await row(/Mesa 1/)).getByRole("button", { name: "Desativar" }));
    expect(await screen.findByText(/Feche ou troque de mesa/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver comandas da mesa" })).toHaveAttribute("href", "/comandas?mesa=m1");
    expect(api.calls[0].url.searchParams.get("includeInactive")).toBe("true");
  });
  test("número repetido aparece no campo", async () => {
    fakeApi({ "GET /dining-tables": TABLES, "POST /dining-tables": fail(409, "DINING_TABLE_NUMBER_IN_USE") });
    const { user } = renderApp(<TablesPage />);
    await user.click(await screen.findByRole("button", { name: "Nova mesa" }));
    await user.type(dialog().getByLabelText("Número"), "1");
    await user.click(dialog().getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Já existe uma mesa com esse número.")).toBeVisible();
  });
});

describe("equipe", () => {
  const me = { ...ADMIN, isActive: true, createdAt: "2026-01-01T00:00:00Z" };
  const leo = { ...me, id: "u2", name: "Léo Lima", email: "leo@bar.test", role: "EMPLOYEE" as const };

  test("não oferece desativar a si mesmo nem mudar o próprio papel", async () => {
    fakeApi({ "GET /users": [me, leo] });
    const { user } = renderApp(<TeamPage />);
    const mine = await row(/Ana Souza/);
    expect(mine.queryByRole("button", { name: "Desativar" })).not.toBeInTheDocument();
    expect(mine.queryByRole("button", { name: "Definir senha" })).not.toBeInTheDocument();
    await user.click(mine.getByRole("button", { name: "Editar" }));
    expect(dialog().queryByLabelText("Papel")).not.toBeInTheDocument();
  });

  test("desativar avisa da desconexão; LAST_ADMIN é explicado", async () => {
    const api = fakeApi({ "GET /users": [me, leo], "PATCH /users/u2": fail(409, "LAST_ADMIN") });
    const { user } = renderApp(<TeamPage />);
    await user.click((await row(/Léo/)).getByRole("button", { name: "Desativar" }));
    expect(dialog().getByText(/desconectad/)).toBeVisible();
    await user.click(dialog().getByRole("button", { name: "Desativar" }));
    expect(await dialog().findByText(/pelo menos um administrador/)).toBeVisible();
    expect(api.bodies("PATCH /users/u2")).toEqual([{ isActive: false }]);
  });

  test("cria com e-mail repetido e define senha", async () => {
    const api = fakeApi({ "GET /users": [me, leo], "POST /users": fail(409, "EMAIL_IN_USE"), "POST /users/u2/password": () => new Response(null, { status: 204 }) });
    const { user } = renderApp(<TeamPage />);
    await user.click(await screen.findByRole("button", { name: "Adicionar pessoa" }));
    await user.type(dialog().getByLabelText("Nome"), "Bia");
    await user.type(dialog().getByLabelText("E-mail"), "leo@bar.test");
    await user.type(dialog().getByLabelText("Senha inicial"), "senha-boa-1");
    await user.click(dialog().getByRole("button", { name: "Salvar" }));
    expect(await screen.findByText("Este e-mail já está em uso.")).toBeVisible();
    expect(api.bodies("POST /users")).toEqual([{ name: "Bia", email: "leo@bar.test", password: "senha-boa-1", role: "EMPLOYEE" }]);
    await user.click(dialog().getByRole("button", { name: "Voltar" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click((await row(/Léo/)).getByRole("button", { name: "Definir senha" }));
    await user.type(dialog().getByLabelText("Nova senha"), "outra-boa-1");
    await user.click(dialog().getByRole("button", { name: "Definir senha" }));
    await waitFor(() => expect(api.bodies("POST /users/u2/password")).toEqual([{ password: "outra-boa-1" }]));
  });
});

describe("histórico", () => {
  test("usa o dia do restaurante e carrega mais pelo cursor", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-03-10T07:00:00Z"), toFake: ["Date"] }); // 04:00 em SP: ainda dia 9
    const closed = tab({ status: "CLOSED", closedAt: "2026-03-10T01:00:00Z" });
    const api = fakeApi({
      "GET /restaurant": RESTAURANT,
      "GET /tabs": ({ url }) => Response.json(url.searchParams.has("cursor") ? { items: [{ ...closed, id: "t9", number: 9 }], nextCursor: null } : { items: [closed], nextCursor: "t1" }),
    });
    const { user } = renderApp(<HistoryPage />);
    await screen.findByRole("row", { name: /7/ });
    const query = api.calls.find((c) => c.key === "GET /tabs")!.url.searchParams;
    expect(Object.fromEntries(query)).toMatchObject({ status: "CLOSED", closedFrom: "2026-03-09T08:00:00.000Z", closedTo: "2026-03-10T08:00:00.000Z" });
    await user.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(await screen.findByRole("link", { name: "Comanda 9" })).toHaveAttribute("href", "/comandas/t9");
    expect(screen.getByRole("link", { name: "Comanda 7" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Carregar mais" })).not.toBeInTheDocument();
  });
});

describe("vendas", () => {
  test("começa por hoje no fuso do restaurante e troca para 7 dias", async () => {
    vi.useFakeTimers({ now: Date.parse("2026-03-10T07:00:00Z"), toFake: ["Date"] });
    const report = {
      from: "2026-03-09", to: "2026-03-09", timezone: RESTAURANT.timezone, dayCutoffHour: 5,
      totals: { tabCount: 2, subtotalCents: 10000, serviceFeeCents: 1000, totalCents: 11000, averageTicketCents: 5500 },
      byDay: [{ date: "2026-03-09", tabCount: 2, subtotalCents: 10000, serviceFeeCents: 1000, totalCents: 11000 }],
      byProduct: [{ productId: "p1", productName: "Cerveja", quantity: 5, totalCents: 6000 }],
      byEmployee: [{ user: { id: "u2", name: "Léo" }, itemQuantity: 5, itemsTotalCents: 6000, tabsClosed: 2 }],
    };
    const api = fakeApi({ "GET /restaurant": RESTAURANT, "GET /reports/sales": report });
    const { user } = renderApp(<ReportPage />);
    expect(await screen.findByRole("row", { name: /Cerveja/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /Léo/ })).toBeInTheDocument();
    const periods = () => api.calls.filter((c) => c.key === "GET /reports/sales").map((c) => c.url.search);
    expect(periods()).toEqual(["?from=2026-03-09&to=2026-03-09"]);
    await user.click(screen.getByRole("button", { name: "7 dias" }));
    await waitFor(() => expect(periods()).toContain("?from=2026-03-03&to=2026-03-09"));
  });
});
