import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TextField from "@mui/material/TextField";
import { toApiError } from "@/lib/api-error";
import { FieldError, FormDialog } from "./form-dialog";

function setup(onSubmit: (data: FormData) => Promise<unknown>) {
  const onClose = vi.fn();
  render(
    <FormDialog open title="Nova mesa" submitLabel="Salvar" onClose={onClose} onSubmit={onSubmit} codeFields={{ DINING_TABLE_NUMBER_IN_USE: "number" }}>
      {(errors) => <TextField name="number" label="Número" error={!!errors.number} helperText={errors.number} />}
    </FormDialog>,
  );
  return { onClose, user: userEvent.setup() };
}

test("envia os dados e fecha", async () => {
  const onSubmit = vi.fn(async () => {});
  const { onClose, user } = setup(onSubmit);
  await user.type(screen.getByLabelText("Número"), "7");
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect((onSubmit.mock.calls as unknown as [FormData][])[0][0].get("number")).toBe("7");
});

test("não fecha nem reenvia enquanto salva", async () => {
  let finish!: () => void;
  const onSubmit = vi.fn(() => new Promise<void>((r) => (finish = r)));
  const { onClose, user } = setup(onSubmit);
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  await user.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  finish();
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

test("erro da API com campo conhecido aparece no campo", async () => {
  const { onClose, user } = setup(async () => {
    throw toApiError(409, { code: "DINING_TABLE_NUMBER_IN_USE" });
  });
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByText("Já existe uma mesa com esse número.")).toBeVisible();
  expect(screen.getByLabelText("Número")).toBeInvalid();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("validação local e erro geral", async () => {
  const { user } = setup(
    vi.fn().mockRejectedValueOnce(new FieldError("number", "Informe o número.")).mockRejectedValueOnce(new Error("x")),
  );
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByText("Informe o número.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Salvar" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Algo deu errado");
  expect(screen.queryByText("Informe o número.")).not.toBeInTheDocument();
});
