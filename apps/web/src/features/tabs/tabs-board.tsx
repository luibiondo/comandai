"use client";

import Add from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import NextLink from "next/link";
import { useState } from "react";
import type { TabSummary } from "@/api/types";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { formatElapsed } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { useRealtimeStatus } from "@/realtime/realtime-provider";
import { OpenTabDialog } from "./open-tab-dialog";
import { useDiningTables, useNow, useOpenTabs } from "./queries";

export function TabsBoard({ initialTableId = "" }: { initialTableId?: string }) {
  const tabs = useOpenTabs();
  const tables = useDiningTables();
  const offline = useRealtimeStatus() === "offline";
  const [opening, setOpening] = useState(false);
  const [number, setNumber] = useState("");
  const [tableId, setTableId] = useState(initialTableId);

  const matches = (tab: TabSummary) =>
    (!number.trim() || String(tab.number).startsWith(number.trim())) &&
    (!tableId || (tableId === "none" ? !tab.diningTable : tab.diningTable?.id === tableId));

  return (
    <>
      <PageHeader title="Comandas abertas">
        <Button variant="contained" startIcon={<Add />} onClick={() => setOpening(true)}>
          Abrir comanda
        </Button>
      </PageHeader>
      {offline && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Sem atualização em tempo real. Atualizando a cada 30 segundos enquanto reconecta.
        </Alert>
      )}
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 2, mb: 3, maxWidth: 480 }}>
        <TextField label="Número da comanda" value={number} onChange={(event) => setNumber(event.target.value)} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
        <TextField select label="Mesa" value={tables.data ? tableId : ""} onChange={(event) => setTableId(event.target.value)} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
          <MenuItem value="">Todas</MenuItem>
          <MenuItem value="none">Sem mesa</MenuItem>
          {tables.data?.map((table) => (
            <MenuItem key={table.id} value={table.id}>
              Mesa {table.number}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <QueryView query={tabs}>
        {({ items }) => {
          const visible = items.filter(matches);
          if (visible.length === 0)
            return <EmptyState>{items.length === 0 ? "Nenhuma comanda aberta." : "Nenhuma comanda com esse filtro."}</EmptyState>;
          return (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {visible.map((tab) => (
                <TabCard key={tab.id} tab={tab} />
              ))}
            </Box>
          );
        }}
      </QueryView>
      {opening && <OpenTabDialog onClose={() => setOpening(false)} />}
    </>
  );
}

function TabCard({ tab }: { tab: TabSummary }) {
  const now = useNow();
  const place = tab.diningTable ? `Mesa ${tab.diningTable.number}` : "Sem mesa";
  return (
    <Card>
      <CardActionArea component={NextLink} href={`/comandas/${tab.id}`} sx={{ p: 2, height: "100%" }}>
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", gap: 1 }}>
          <Typography component="h2" variant="h2">
            Comanda {tab.number}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
            {formatElapsed(tab.openedAt, now)}
          </Typography>
        </Stack>
        <Typography variant="body2" noWrap sx={{ color: "text.secondary", mt: 0.5 }}>
          {[place, tab.customerName].filter(Boolean).join(" · ")}
        </Typography>
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", mt: 2 }}>
          <Typography variant="body2">{tab.activeItemCount === 1 ? "1 item" : `${tab.activeItemCount} itens`}</Typography>
          <Typography sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{formatCents(tab.totals.totalCents)}</Typography>
        </Stack>
      </CardActionArea>
    </Card>
  );
}
