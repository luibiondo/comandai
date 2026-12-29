"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useFormSubmit } from "@/components/use-form-submit";
import { requireEmail, requirePassword, requireText } from "@/lib/form";
import { sessionStore } from "@/session/session-store";

export function SignupForm() {
  const router = useRouter();
  const { handleSubmit, saving, error, fieldErrors } = useFormSubmit(
    async (data) => {
      await sessionStore.signup({
        restaurantName: requireText(data, "restaurantName", "o nome do restaurante"),
        name: requireText(data, "name", "seu nome"),
        email: requireEmail(data),
        password: requirePassword(data, "password"),
      });
      router.replace("/comandas");
    },
    { EMAIL_IN_USE: "email" },
  );
  const field = (name: string) => ({ name, error: !!fieldErrors[name], helperText: fieldErrors[name] });
  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack spacing={2}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField {...field("restaurantName")} label="Nome do restaurante" autoFocus slotProps={{ htmlInput: { maxLength: 80 } }} />
        <TextField {...field("name")} label="Seu nome" autoComplete="name" slotProps={{ htmlInput: { maxLength: 120 } }} />
        <TextField {...field("email")} label="E-mail" type="email" autoComplete="username" />
        <TextField {...field("password")} label="Senha" type="password" autoComplete="new-password" helperText={fieldErrors.password ?? "Pelo menos 8 caracteres."} />
        <Button type="submit" variant="contained" size="large" disabled={saving}>
          Criar restaurante
        </Button>
        <Button component={NextLink} href="/entrar">
          Já tenho conta
        </Button>
      </Stack>
    </form>
  );
}
