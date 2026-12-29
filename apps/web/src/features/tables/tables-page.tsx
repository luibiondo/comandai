"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useQuery } from "@tanstack/react-query";
import NextLink from "next/link";
import { useState } from "react";
import type { DiningTable } from "@/api/types";
import { DataTable } from "@/components/data-table";
import { FormDialog } from "@/components/form-dialog";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { api, unwrap } from "@/lib/api-client";
import { hasCode } from "@/lib/api-error";
import { requireInteger } from "@/lib/form";
import { errorMessage } from "@/lib/messages";
import { useAction, useRowAction } from "@/lib/use-action";

export function TablesPage() {
  const tables = useQuery({
    queryKey: ["dining-tables", "all"],
    queryFn: () => unwrap(api.GET("/dining-tables", { params: { query: { includeInactive: "true" } } })),
  });
  const run = useAction("dining-tables");
  const row = useRowAction();
  const [editing, setEditing] = useState<DiningTable | "new" | null>(null);
  const toggle = (table: DiningTable) =>
    row.run(table.id, () => run(api.PATCH("/dining-tables/{id}", { params: { path: { id: table.id } }, body: { isActive: !table.isActive } })));

  return (
    <>
      <PageHeader title="Mesas">
        <Button variant="contained" onClick={() => setEditing("new")}>
          Nova mesa
        </Button>
      </PageHeader>
      {row.error !== null && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            hasCode(row.error, "DINING_TABLE_HAS_OPEN_TABS") ? (
              <Button color="inherit" size="small" component={NextLink} href={`/comandas?mesa=${row.failedId}`}>
                Ver comandas da mesa
              </Button>
            ) : undefined
          }
        >
          {errorMessage(row.error)}
        </Alert>
      )}
      <QueryView query={tables}>
        {(data) =>
          data.length === 0 ? (
            <EmptyState>Cadastre as mesas do salão.</EmptyState>
          ) : (
            <DataTable
              label="Mesas"
              rows={data}
              rowKey={(table) => table.id}
              dimmed={(table) => !table.isActive}
              columns={[
                { header: "Mesa", render: (table) => `Mesa ${table.number}` },
                { header: "Situação", render: (table) => (!table.isActive ? "Desativada" : table.openTabCount === 0 ? "Livre" : table.openTabCount === 1 ? "1 comanda aberta" : `${table.openTabCount} comandas abertas`) },
                {
                  header: "Ações",
                  actions: true,
                  render: (table) => (
                    <>
                      <Button size="small" onClick={() => setEditing(table)}>
                        Editar
                      </Button>
                      <Button size="small" color="inherit" disabled={row.busyId !== null} onClick={() => void toggle(table)}>
                        {table.isActive ? "Desativar" : "Ativar"}
                      </Button>
                    </>
                  ),
                },
              ]}
            />
          )
        }
      </QueryView>
      {editing && <TableDialog table={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function TableDialog({ table, onClose }: { table?: DiningTable; onClose: () => void }) {
  const run = useAction("dining-tables", "tabs");
  async function submit(data: FormData) {
    const body = { number: requireInteger(data, "number", 1, 9999) };
    await (table ? run(api.PATCH("/dining-tables/{id}", { params: { path: { id: table.id } }, body })) : run(api.POST("/dining-tables", { body })));
  }
  return (
    <FormDialog open title={table ? `Editar mesa ${table.number}` : "Nova mesa"} submitLabel="Salvar" onClose={onClose} onSubmit={submit} codeFields={{ DINING_TABLE_NUMBER_IN_USE: "number" }}>
      {(errors) => <TextField name="number" label="Número" autoFocus defaultValue={table?.number} error={!!errors.number} helperText={errors.number} slotProps={{ htmlInput: { inputMode: "numeric" } }} />}
    </FormDialog>
  );
}
