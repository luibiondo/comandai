"use client";

import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { Restaurant } from "@/api/types";
import { PageHeader, QueryView } from "@/components/page";
import { FieldError, useFormSubmit } from "@/components/use-form-submit";
import { api, unwrap } from "@/lib/api-client";
import { requirePassword } from "@/lib/form";
import { sessionStore } from "@/session/session-store";
import { changedFields, readRestaurantForm } from "./settings-form";
import { useRestaurant } from "./use-restaurant";

export function SettingsPage() {
  const restaurant = useRestaurant();
  return (
    <>
      <PageHeader title="Configurações" />
      <Stack spacing={3} sx={{ maxWidth: 560 }}>
        <QueryView query={restaurant}>{(data) => <RestaurantForm restaurant={data} />}</QueryView>
        <PasswordForm />
      </Stack>
    </>
  );
}

function RestaurantForm({ restaurant }: { restaurant: Restaurant }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [timezones] = useState(() => [
    ...new Set([restaurant.timezone, ...Intl.supportedValuesOf("timeZone").filter((zone) => zone.includes("/"))]),
  ]);
  const { handleSubmit, saving, error, fieldErrors } = useFormSubmit(async (data) => {
    setSaved(false);
    const body = changedFields(restaurant, readRestaurantForm(data));
    if (Object.keys(body).length > 0) {
      queryClient.setQueryData(["restaurant"], await unwrap(api.PATCH("/restaurant", { body })));
    }
    setSaved(true);
  });
  const field = (name: string, hint?: string) => ({ name, error: !!fieldErrors[name], helperText: fieldErrors[name] ?? hint });
  return (
    <Paper component="form" onSubmit={handleSubmit} noValidate sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Typography variant="h2">Restaurante</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {saved && <Alert severity="success">Configurações salvas.</Alert>}
        <TextField {...field("name")} label="Nome" defaultValue={restaurant.name} slotProps={{ htmlInput: { maxLength: 80 } }} />
        <TextField {...field("serviceFeePercent", "De 0 a 30. Vale para as próximas contas fechadas.")} label="Taxa de serviço (%)" defaultValue={restaurant.serviceFeePercent} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
        <Autocomplete
          options={timezones}
          defaultValue={restaurant.timezone}
          disableClearable
          renderInput={(params) => <TextField {...params} {...field("timezone")} label="Fuso horário" />}
        />
        <TextField {...field("dayCutoffHour", "De 0 a 11. O que fecha antes dessa hora conta como venda do dia anterior.")} label="Hora de virada do dia" defaultValue={restaurant.dayCutoffHour} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
        <Button type="submit" variant="contained" disabled={saving} sx={{ alignSelf: "flex-start" }}>
          Salvar
        </Button>
      </Stack>
    </Paper>
  );
}

function PasswordForm() {
  // Trocar a chave recria o formulário, para nenhuma senha ficar na tela.
  const [version, setVersion] = useState(0);
  return <PasswordFields key={version} done={version > 0} onDone={() => setVersion((v) => v + 1)} />;
}

function PasswordFields({ done, onDone }: { done: boolean; onDone: () => void }) {
  const { handleSubmit, saving, error, fieldErrors } = useFormSubmit(
    async (data) => {
      const currentPassword = String(data.get("currentPassword") ?? "");
      if (!currentPassword) throw new FieldError("currentPassword", "Informe a senha atual.");
      const newPassword = requirePassword(data, "newPassword");
      if (data.get("confirmation") !== newPassword) throw new FieldError("confirmation", "As senhas não são iguais.");
      await sessionStore.changePassword({ currentPassword, newPassword });
      onDone();
    },
    { INVALID_CURRENT_PASSWORD: "currentPassword" },
  );
  const field = (name: string) => ({ name, type: "password", error: !!fieldErrors[name], helperText: fieldErrors[name] });
  return (
    <Paper component="form" onSubmit={handleSubmit} noValidate sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Typography variant="h2">Minha senha</Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {done && !saving && <Alert severity="success">Senha trocada. Seus outros aparelhos foram desconectados.</Alert>}
        <TextField {...field("currentPassword")} label="Senha atual" autoComplete="current-password" />
        <TextField {...field("newPassword")} label="Nova senha" autoComplete="new-password" />
        <TextField {...field("confirmation")} label="Repita a nova senha" autoComplete="new-password" />
        <Button type="submit" variant="contained" disabled={saving} sx={{ alignSelf: "flex-start" }}>
          Trocar senha
        </Button>
      </Stack>
    </Paper>
  );
}
