"use client";

import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import type { Schemas, TabDetail } from "@/api/types";
import { FormDialog } from "@/components/form-dialog";
import { api } from "@/lib/api-client";
import { readText, requireInteger, requireText } from "@/lib/form";
import { formatCents } from "@/lib/money";
import { useTabAction } from "./queries";
import { TableSelect } from "./table-select";

type DialogProps = { tab: TabDetail; onClose: () => void };

export function ReasonDialog({ title, submitLabel, danger = false, onClose, onConfirm }: { title: string; submitLabel: string; danger?: boolean; onClose: () => void; onConfirm: (reason: string) => Promise<unknown> }) {
  return (
    <FormDialog open title={title} submitLabel={submitLabel} submitColor={danger ? "error" : "primary"} onClose={onClose} onSubmit={(data) => onConfirm(requireText(data, "reason", "o motivo", 3))}>
      {(errors) => <TextField name="reason" label="Motivo" autoFocus multiline maxRows={4} error={!!errors.reason} helperText={errors.reason ?? "De 3 a 200 caracteres."} slotProps={{ htmlInput: { maxLength: 200 } }} />}
    </FormDialog>
  );
}

/** Só os campos alterados; `null` limpa mesa ou nome. */
export function tabChanges(tab: TabDetail, data: FormData): Schemas["UpdateTabRequest"] {
  const number = requireInteger(data, "number", 1, 9999);
  const diningTableId = readText(data, "diningTableId") || null;
  const customerName = readText(data, "customerName") || null;
  return {
    ...(number !== tab.number && { number }),
    ...(diningTableId !== (tab.diningTable?.id ?? null) && { diningTableId }),
    ...(customerName !== tab.customerName && { customerName }),
  };
}

export function EditTabDialog({ tab, onClose }: DialogProps) {
  const run = useTabAction();
  async function submit(data: FormData) {
    const body = tabChanges(tab, data);
    if (Object.keys(body).length > 0) await run(api.PATCH("/tabs/{id}", { params: { path: { id: tab.id } }, body }));
  }
  return (
    <FormDialog open title={`Editar comanda ${tab.number}`} submitLabel="Salvar" onClose={onClose} onSubmit={submit} codeFields={{ TAB_NUMBER_IN_USE: "number", DINING_TABLE_NOT_FOUND: "diningTableId" }}>
      {(errors) => (
        <>
          <TextField name="number" label="Número" defaultValue={tab.number} error={!!errors.number} helperText={errors.number} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
          <TableSelect current={tab.diningTable} error={errors.diningTableId} />
          <TextField name="customerName" label="Nome do cliente" defaultValue={tab.customerName ?? ""} slotProps={{ htmlInput: { maxLength: 80 } }} />
        </>
      )}
    </FormDialog>
  );
}

export function CloseTabDialog({ tab, onClose }: DialogProps) {
  const run = useTabAction();
  const [withFee, setWithFee] = useState(true);
  const { subtotalCents, serviceFeeCents, totalCents } = tab.totals;
  const submit = () =>
    run(api.POST("/tabs/{id}/close", { params: { path: { id: tab.id } }, body: { includeServiceFee: withFee } }));
  return (
    <FormDialog open title={`Fechar comanda ${tab.number}`} submitLabel="Fechar conta" onClose={onClose} onSubmit={submit}>
      {() => (
        <>
          <FormControlLabel label="Cobrar taxa de serviço" control={<Switch checked={withFee} onChange={(event) => setWithFee(event.target.checked)} />} />
          <Stack spacing={0.5}>
            <Line label="Subtotal" cents={subtotalCents} />
            <Line label="Taxa de serviço" cents={withFee ? serviceFeeCents : 0} />
            <Line label="Total" cents={withFee ? totalCents : subtotalCents} strong />
          </Stack>
        </>
      )}
    </FormDialog>
  );
}

export function Line({ label, cents, strong = false }: { label: string; cents: number; strong?: boolean }) {
  const sx = { fontWeight: strong ? 600 : 400, fontSize: strong ? "1.125rem" : undefined };
  return (
    <Stack direction="row" sx={{ justifyContent: "space-between" }}>
      <Typography sx={sx}>{label}</Typography>
      <Typography sx={{ ...sx, fontVariantNumeric: "tabular-nums" }} data-testid={strong ? "total" : undefined}>
        {formatCents(cents)}
      </Typography>
    </Stack>
  );
}
