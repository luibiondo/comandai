"use client";

import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { ReactNode } from "react";

export type Column<T> = { header: string; render: (row: T) => ReactNode; numeric?: boolean; actions?: boolean };

/** Em telas estreitas a tabela rola, mas as ações ficam sempre à mão. */
const actionsCell = {
  whiteSpace: "nowrap",
  position: { xs: "sticky", md: "static" },
  right: 0,
  bgcolor: "background.paper",
  "& .MuiButton-root": { display: { xs: "block", md: "inline-flex" }, ml: { xs: "auto", md: 0 } },
} as const;

export function DataTable<T>({ label, columns, rows, rowKey, dimmed }: { label: string; columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; dimmed?: (row: T) => boolean }) {
  return (
    <TableContainer component={Paper}>
      <Table aria-label={label} size="small">
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableCell key={column.header} align={column.numeric || column.actions ? "right" : "left"} sx={column.actions ? actionsCell : undefined}>
                {column.header}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={rowKey(row)} hover sx={{ "&:last-child td": { borderBottom: 0 }, "& td": { py: 1, color: dimmed?.(row) ? "text.secondary" : undefined } }}>
              {columns.map((column) => (
                <TableCell key={column.header} align={column.numeric || column.actions ? "right" : "left"} sx={column.actions ? actionsCell : column.numeric ? { whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" } : undefined}>
                  {column.render(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
