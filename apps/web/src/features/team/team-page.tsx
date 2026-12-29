"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Schemas, User } from "@/api/types";
import { DataTable } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { PageHeader, QueryView } from "@/components/page";
import { api, unwrap } from "@/lib/api-client";
import { requireEmail, requirePassword, requireText } from "@/lib/form";
import { errorMessage } from "@/lib/messages";
import { useAction, useRowAction } from "@/lib/use-action";
import { useCurrentUser } from "@/session/use-session";

const ROLES = { ADMIN: "Administrador", EMPLOYEE: "Garçom" } as const;
type Role = User["role"];
type Dialog = { type: "create" } | { type: "edit" | "password" | "deactivate"; person: User };

export function TeamPage() {
  const me = useCurrentUser();
  const users = useQuery({ queryKey: ["users"], queryFn: () => unwrap(api.GET("/users")) });
  const run = useAction("users");
  const row = useRowAction();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const update = (person: User, body: Schemas["UpdateUserRequest"]) => run(api.PATCH("/users/{id}", { params: { path: { id: person.id } }, body }));

  return (
    <>
      <PageHeader title="Equipe">
        <Button variant="contained" onClick={() => setDialog({ type: "create" })}>
          Adicionar pessoa
        </Button>
      </PageHeader>
      {row.error !== null && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {errorMessage(row.error)}
        </Alert>
      )}
      <QueryView query={users}>
        {(data) => (
          <DataTable
            label="Equipe"
            rows={data}
            rowKey={(person) => person.id}
            dimmed={(person) => !person.isActive}
            columns={[
              { header: "Nome", render: (person) => (person.id === me.id ? `${person.name} (você)` : person.name) },
              { header: "E-mail", render: (person) => person.email },
              { header: "Papel", render: (person) => (person.isActive ? ROLES[person.role] : `${ROLES[person.role]} · desativado`) },
              {
                header: "Ações",
                actions: true,
                render: (person) => (
                  <>
                    <Button size="small" onClick={() => setDialog({ type: "edit", person })}>
                      Editar
                    </Button>
                    {person.id !== me.id && (
                      <>
                        <Button size="small" onClick={() => setDialog({ type: "password", person })}>
                          Definir senha
                        </Button>
                        {person.isActive ? (
                          <Button size="small" color="inherit" onClick={() => setDialog({ type: "deactivate", person })}>
                            Desativar
                          </Button>
                        ) : (
                          <Button size="small" color="inherit" disabled={row.busyId !== null} onClick={() => void row.run(person.id, () => update(person, { isActive: true }))}>
                            Ativar
                          </Button>
                        )}
                      </>
                    )}
                  </>
                ),
              },
            ]}
          />
        )}
      </QueryView>

      {dialog?.type === "create" && (
        <FormDialog
          open
          title="Adicionar pessoa"
          submitLabel="Salvar"
          onClose={close}
          codeFields={{ EMAIL_IN_USE: "email" }}
          onSubmit={(data) =>
            run(
              api.POST("/users", {
                body: { name: requireText(data, "name", "o nome"), email: requireEmail(data), password: requirePassword(data, "password"), role: data.get("role") as Role },
              }),
            )
          }
        >
          {(errors) => (
            <>
              <NameField error={errors.name} />
              <TextField name="email" label="E-mail" type="email" autoComplete="off" error={!!errors.email} helperText={errors.email} />
              <TextField name="password" label="Senha inicial" type="password" autoComplete="new-password" error={!!errors.password} helperText={errors.password ?? "Pelo menos 8 caracteres."} />
              <RoleField value="EMPLOYEE" />
            </>
          )}
        </FormDialog>
      )}
      {dialog?.type === "edit" && (
        <FormDialog
          open
          title={`Editar ${dialog.person.name}`}
          submitLabel="Salvar"
          onClose={close}
          onSubmit={(data) => {
            const role = data.get("role") as Role | null;
            return update(dialog.person, { name: requireText(data, "name", "o nome"), ...(role && role !== dialog.person.role && { role }) });
          }}
        >
          {(errors) => (
            <>
              <NameField value={dialog.person.name} error={errors.name} />
              {dialog.person.id !== me.id && <RoleField value={dialog.person.role} />}
            </>
          )}
        </FormDialog>
      )}
      {dialog?.type === "password" && (
        <FormDialog
          open
          title={`Definir senha de ${dialog.person.name}`}
          submitLabel="Definir senha"
          onClose={close}
          onSubmit={(data) => run(api.POST("/users/{id}/password", { params: { path: { id: dialog.person.id } }, body: { password: requirePassword(data, "password") } }))}
        >
          {(errors) => (
            <>
              <Typography>A pessoa será desconectada de todos os aparelhos.</Typography>
              <TextField name="password" label="Nova senha" type="password" autoFocus autoComplete="new-password" error={!!errors.password} helperText={errors.password ?? "Pelo menos 8 caracteres."} />
            </>
          )}
        </FormDialog>
      )}
      {dialog?.type === "deactivate" && (
        <FormDialog open title={`Desativar ${dialog.person.name}?`} submitLabel="Desativar" submitColor="error" onClose={close} onSubmit={() => update(dialog.person, { isActive: false })}>
          {() => <Typography>A pessoa será desconectada na hora e não poderá mais entrar. Dá para ativar de novo depois.</Typography>}
        </FormDialog>
      )}
    </>
  );
}

function NameField({ value, error }: { value?: string; error?: string }) {
  return <TextField name="name" label="Nome" autoFocus defaultValue={value} error={!!error} helperText={error} slotProps={{ htmlInput: { maxLength: 120 } }} />;
}

function RoleField({ value }: { value: Role }) {
  return (
    <TextField select name="role" label="Papel" defaultValue={value} helperText="Administrador usa o portal; garçom usa só o app.">
      {Object.entries(ROLES).map(([role, label]) => (
        <MenuItem key={role} value={role}>
          {label}
        </MenuItem>
      ))}
    </TextField>
  );
}
