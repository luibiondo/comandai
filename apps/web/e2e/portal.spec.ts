import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { API_URL } from "./config";

const PASSWORD = "comandai123"; // seed de desenvolvimento
let context: BrowserContext;
let page: Page;

/** Para conferir o visual: SCREENSHOTS=/pasta npm run test:e2e. */
async function shot(name: string) {
  if (process.env.SCREENSHOTS) await page.screenshot({ path: `${process.env.SCREENSHOTS}/${name}.png`, fullPage: true });
}

async function login(target: Page, email: string, password: string) {
  await target.getByLabel("E-mail").fill(email);
  await target.getByLabel("Senha").fill(password);
  await target.getByRole("button", { name: "Entrar" }).click();
}

// Uma sessão só para o arquivo: a API limita os logins por minuto.
test.describe.configure({ mode: "serial" });
test.beforeAll(async ({ browser }) => {
  context = await browser.newContext();
  page = await context.newPage();
});
test.afterAll(() => context.close());

test("protege as telas e recusa senha errada e garçom", async () => {
  await page.goto("/comandas");
  await expect(page).toHaveURL("/entrar");
  await login(page, "admin@comandai.dev", "errada");
  await expect(page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." })).toBeVisible();
  await login(page, "garcom@comandai.dev", PASSWORD);
  await expect(page.getByText(/Use o app do garçom/)).toBeVisible();
  expect(await context.cookies()).toEqual([]);
});

test("entra, e o refresh token fica fora do alcance da página", async () => {
  await login(page, "admin@comandai.dev", PASSWORD);
  await expect(page.getByRole("heading", { name: "Comandas abertas" })).toBeVisible();
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ name: "comandai_rt", httpOnly: true, sameSite: "Lax", secure: true });
  const visible = await page.evaluate(() => document.cookie + JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
  expect(visible).not.toContain(cookie.value);
});

test("duas abas recarregadas juntas continuam logadas", async () => {
  const other = await context.newPage();
  await other.goto("/mesas");
  await Promise.all([page.reload(), other.reload()]);
  await expect(page.getByRole("heading", { name: "Comandas abertas" })).toBeVisible();
  await expect(other.getByRole("heading", { name: "Mesas" })).toBeVisible();
  await other.close();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Comandas abertas" })).toBeVisible();
});

test("comanda: abre, lança, fecha sem taxa e reabre", async () => {
  await page.getByRole("button", { name: "Abrir comanda" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Número (opcional)").fill("300");
  await dialog.getByLabel("Nome do cliente (opcional)").fill("Retirada");
  await dialog.getByRole("button", { name: "Abrir comanda" }).click();
  await expect(page.getByRole("heading", { name: "Lançar na comanda 300" })).toBeVisible();
  await page.getByLabel("Buscar no cardápio").fill("file");
  await page.getByRole("button", { name: /Filé à parmegiana/ }).click();
  await shot("lancar");
  await page.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(page.getByText("1× Filé à parmegiana")).toBeVisible();
  await expect(page.getByTestId("total")).toHaveText(/63,80/);

  await page.getByRole("button", { name: "Fechar conta" }).click();
  await dialog.getByLabel("Cobrar taxa de serviço").click();
  await expect(dialog.getByTestId("total")).toHaveText(/58,00/);
  await dialog.getByRole("button", { name: "Fechar conta" }).click();
  await expect(page.getByText("Fechada", { exact: true })).toBeVisible();
  await expect(page.getByTestId("total")).toHaveText(/58,00/);

  await page.getByRole("button", { name: "Reabrir" }).click();
  await dialog.getByLabel("Motivo").fill("Cliente voltou");
  await dialog.getByRole("button", { name: "Reabrir" }).click();
  await expect(page.getByText("Aberta", { exact: true })).toBeVisible();
  await expect(page.getByText(/Cliente voltou/)).toBeVisible();
  await shot("comanda");
});

test("comanda aberta pelo garçom aparece ao vivo", async ({ request }) => {
  await page.getByRole("link", { name: "Comandas" }).click();
  await expect(page.getByRole("link", { name: /Comanda 300/ })).toBeVisible();
  const { accessToken } = await (await request.post(`${API_URL}/auth/login`, { data: { email: "garcom@comandai.dev", password: PASSWORD } })).json();
  const opened = await request.post(`${API_URL}/tabs`, { headers: { authorization: `Bearer ${accessToken}` }, data: { number: 77 } });
  expect(opened.status()).toBe(201);
  // Bem abaixo dos 30 s da consulta de reserva: só o tempo real chega a tempo.
  await expect(page.getByRole("link", { name: /Comanda 77/ })).toBeVisible({ timeout: 5000 });
});

test("cria produto e vê no cardápio", async () => {
  await page.getByRole("link", { name: "Cardápio" }).click();
  await page.getByRole("button", { name: "Novo produto" }).click();
  await page.getByLabel("Nome").fill("Caipirinha");
  await page.getByLabel("Preço (R$)").fill("18,90");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("row", { name: /Caipirinha/ })).toContainText("18,90");
});

test("vendas dos últimos 7 dias e histórico", async () => {
  await page.getByRole("link", { name: "Vendas" }).click();
  await page.getByRole("button", { name: "7 dias" }).click();
  await expect(page.getByRole("table", { name: "Vendas por dia" }).getByRole("row")).toHaveCount(8);
  await shot("vendas-7-dias");
  await page.getByRole("link", { name: "Histórico" }).click();
  // O Next mantém a página anterior escondida: sem esperar, o "7 dias" encontrado pode ser o de Vendas.
  await expect(page.getByRole("heading", { level: 1, name: "Histórico de comandas" })).toBeVisible();
  await page.getByRole("button", { name: "7 dias" }).click();
  await expect(page.getByRole("link", { name: /^Comanda \d+$/ }).first()).toBeVisible();
});

test("nenhuma tela estoura a largura no celular nem no notebook", async () => {
  for (const [width, height] of [[1366, 768], [390, 844]]) {
    await page.setViewportSize({ width, height });
    for (const path of ["comandas", "historico", "relatorio", "cardapio", "mesas", "equipe", "configuracoes"]) {
      await page.goto(`/${path}`);
      await expect(page.getByRole("progressbar")).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await shot(`${path}-${width}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} em ${width}px`).toBeLessThanOrEqual(0);
    }
  }
  await page.setViewportSize({ width: 1366, height: 768 });
});

test("Sair encerra a sessão", async () => {
  await page.goto("/equipe");
  await expect(page.getByRole("row", { name: /Admin Exemplo/ })).toBeVisible();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/equipe");
  await expect(page).toHaveURL("/entrar");
});
