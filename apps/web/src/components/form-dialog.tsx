"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import { useId, type ReactNode } from "react";
import { useFormSubmit, type CodeFields, type FieldErrors } from "./use-form-submit";

export { FieldError } from "./use-form-submit";

type Props = {
  open: boolean;
  title: string;
  submitLabel: string;
  submitColor?: "primary" | "error";
  /** `code` da API -> nome do campo que deve mostrar o erro. */
  codeFields?: CodeFields;
  onClose: () => void;
  onSubmit: (data: FormData) => Promise<unknown>;
  children: (errors: FieldErrors) => ReactNode;
};

/** Diálogo com formulário. Não fecha enquanto salva; em erro, continua aberto. */
export function FormDialog({ open, onClose, ...props }: Props) {
  // O conteúdo é desmontado ao fechar: cada abertura começa limpa.
  return open ? <OpenDialog onClose={onClose} {...props} /> : null;
}

function OpenDialog({ title, submitLabel, submitColor = "primary", codeFields, onClose, onSubmit, children }: Omit<Props, "open">) {
  const titleId = useId();
  const form = useFormSubmit(async (data) => {
    await onSubmit(data);
    onClose();
  }, codeFields);
  return (
    <Dialog open onClose={() => !form.saving && onClose()} aria-labelledby={titleId} fullWidth maxWidth="xs">
      <form onSubmit={form.handleSubmit} noValidate>
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {form.error && <Alert severity="error">{form.error}</Alert>}
            {children(form.fieldErrors)}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={form.saving}>
            Voltar
          </Button>
          <Button type="submit" variant="contained" color={submitColor} disabled={form.saving}>
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
