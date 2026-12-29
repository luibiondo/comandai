"use client";

import TextField from "@mui/material/TextField";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Schemas } from "@/api/types";
import { FormDialog } from "@/components/form-dialog";
import { api } from "@/lib/api-client";
import { isBusinessRejection } from "@/lib/api-error";
import { readText, requireInteger } from "@/lib/form";
import { newId } from "@/lib/ids";
import { TableSelect } from "./table-select";
import { useTabAction } from "./queries";

export function OpenTabDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const run = useTabAction();
  const [id] = useState(newId);
  /** Pedido que ficou sem resposta: a API pode tê-lo recebido, então só dá para reenviar igual. */
  const [pending, setPending] = useState<Schemas["OpenTabRequest"] | null>(null);
  const locked = pending !== null;

  async function submit(data: FormData) {
    const customerName = readText(data, "customerName");
    const diningTableId = readText(data, "diningTableId");
    const body = pending ?? {
      id,
      ...(readText(data, "number") && { number: requireInteger(data, "number", 1, 9999) }),
      ...(diningTableId && { diningTableId }),
      ...(customerName && { customerName }),
    };
    try {
      const tab = await run(api.POST("/tabs", { body }));
      router.push(`/comandas/${tab.id}/lancar`);
    } catch (error) {
      setPending(isBusinessRejection(error) ? null : body);
      throw error;
    }
  }

  return (
    <FormDialog open title="Abrir comanda" submitLabel={locked ? "Tentar de novo" : "Abrir comanda"} onClose={onClose} onSubmit={submit} codeFields={{ TAB_NUMBER_IN_USE: "number", DINING_TABLE_NOT_FOUND: "diningTableId" }}>
      {(errors) => (
        <>
          <TextField name="number" label="Número (opcional)" disabled={locked} error={!!errors.number} helperText={errors.number ?? "Em branco usa o menor número livre."} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
          <TableSelect disabled={locked} error={errors.diningTableId} />
          <TextField name="customerName" label="Nome do cliente (opcional)" disabled={locked} slotProps={{ htmlInput: { maxLength: 80 } }} />
        </>
      )}
    </FormDialog>
  );
}
