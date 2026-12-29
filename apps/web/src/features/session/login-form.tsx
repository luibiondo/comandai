"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { FieldError, useFormSubmit } from "@/components/use-form-submit";
import { ApiError } from "@/lib/api-error";
import { requireEmail } from "@/lib/form";
import { sessionStore } from "@/session/session-store";
import { useSession } from "@/session/use-session";

export function LoginForm() {
  const router = useRouter();
  const { notice } = useSession();
  const form = useFormSubmit(
    async (data) => {
      const email = requireEmail(data);
      const password = String(data.get("password") ?? "");
      if (!password) throw new FieldError("password", "Informe a senha.");
      try {
        await sessionStore.login({ email, password });
      } catch (error) {
        // No login, 401 é credencial errada, não sessão encerrada.
        throw error instanceof ApiError && error.status === 401 ? new ApiError(401, "INVALID_CREDENTIALS") : error;
      }
      router.replace("/comandas");
    },
  );
  const message = form.error ?? notice;
  return (
    <form onSubmit={form.handleSubmit} noValidate>
      <Stack spacing={2}>
        {message && <Alert severity={form.error ? "error" : "info"}>{message}</Alert>}
        <TextField name="email" label="E-mail" type="email" autoComplete="username" autoFocus error={!!form.fieldErrors.email} helperText={form.fieldErrors.email} />
        <TextField name="password" label="Senha" type="password" autoComplete="current-password" error={!!form.fieldErrors.password} helperText={form.fieldErrors.password} />
        <Button type="submit" variant="contained" size="large" disabled={form.saving}>
          Entrar
        </Button>
        <Button component={NextLink} href="/cadastro">
          Cadastrar meu restaurante
        </Button>
      </Stack>
    </form>
  );
}
