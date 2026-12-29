import { screen, waitFor } from "@testing-library/react";
import { fail, fakeApi, renderApp, signIn, TOKEN } from "@/test/http";
import { SettingsPage } from "./settings-page";

const restaurant = { id: "r1", name: "Bar", serviceFeePercent: 10, timezone: "America/Sao_Paulo", dayCutoffHour: 5 };
beforeEach(signIn);
afterEach(() => vi.unstubAllGlobals());

test("salva só o que mudou", async () => {
  const api = fakeApi({ "GET /restaurant": restaurant, "PATCH /restaurant": { ...restaurant, serviceFeePercent: 12 } });
  const { user } = renderApp(<SettingsPage />);
  const fee = await screen.findByLabelText("Taxa de serviço (%)");
  await user.clear(fee);
  await user.type(fee, "12");
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByText("Configurações salvas.")).toBeVisible();
  expect(api.bodies("PATCH /restaurant")).toEqual([{ serviceFeePercent: 12 }]);
});

test("senha: confirmação diferente, senha atual errada e sucesso", async () => {
  const api = fakeApi({ "GET /restaurant": restaurant, "POST /api/session/password": fail(400, "INVALID_CURRENT_PASSWORD") });
  const { user } = renderApp(<SettingsPage />);
  await user.type(await screen.findByLabelText("Senha atual"), "antiga");
  await user.type(screen.getByLabelText("Nova senha"), "nova-senha-1");
  await user.type(screen.getByLabelText("Repita a nova senha"), "nova-senha-2");
  await user.click(screen.getByRole("button", { name: "Trocar senha" }));
  expect(await screen.findByText("As senhas não são iguais.")).toBeVisible();
  expect(api.bodies("POST /api/session/password")).toHaveLength(0);

  await user.clear(screen.getByLabelText("Repita a nova senha"));
  await user.type(screen.getByLabelText("Repita a nova senha"), "nova-senha-1");
  await user.click(screen.getByRole("button", { name: "Trocar senha" }));
  expect(await screen.findByText("Senha atual incorreta.")).toBeVisible();

  api.set("POST /api/session/password", { accessToken: TOKEN, expiresIn: 900 });
  await user.click(screen.getByRole("button", { name: "Trocar senha" }));
  expect(await screen.findByText(/Senha trocada/)).toBeVisible();
  await waitFor(() => expect(screen.getByLabelText("Senha atual")).toHaveValue(""));
});
