"use client";

import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import type { TabDetail } from "@/api/types";
import { useDiningTables } from "./queries";

type Props = { current?: TabDetail["diningTable"]; disabled?: boolean; error?: string };

/** Mesa da comanda. Mantém a mesa atual na lista mesmo se ela foi desativada. */
export function TableSelect({ current = null, disabled, error }: Props) {
  const tables = useDiningTables().data ?? [];
  const options = current && !tables.some((table) => table.id === current.id) ? [current, ...tables] : tables;
  return (
    <TextField select name="diningTableId" label="Mesa" defaultValue={current?.id ?? ""} disabled={disabled} error={!!error} helperText={error} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
      <MenuItem value="">Sem mesa (balcão)</MenuItem>
      {options.map((table) => (
        <MenuItem key={table.id} value={table.id}>
          Mesa {table.number}
        </MenuItem>
      ))}
    </TextField>
  );
}
