"use client";

import RemoveCircleOutline from "@mui/icons-material/RemoveCircleOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import NextLink from "next/link";
import { useState } from "react";
import type { TabDetail, TabItem } from "@/api/types";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { useRestaurant } from "@/features/settings/use-restaurant";
import { api } from "@/lib/api-client";
import { formatDateTime } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { useTab, useTabAction } from "./queries";
import { CloseTabDialog, EditTabDialog, Line, ReasonDialog } from "./tab-dialogs";

export const STATUS = {
  OPEN: { label: "Aberta", color: "success" },
  CLOSED: { label: "Fechada", color: "default" },
  CANCELED: { label: "Cancelada", color: "error" },
} as const;

export function TabPage({ id }: { id: string }) {
  const tab = useTab(id);
  return <QueryView query={tab}>{(data) => <TabView tab={data} />}</QueryView>;
}

type Dialog = "edit" | "close" | "cancel" | "reopen" | TabItem;

function TabView({ tab }: { tab: TabDetail }) {
  const run = useTabAction();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const isOpen = tab.status === "OPEN";
  const path = { id: tab.id };

  return (
    <>
      <PageHeader
        title={
          <Stack component="span" direction="row" sx={{ alignItems: "center", gap: 1.5 }}>
            Comanda {tab.number}
            <Chip component="span" size="small" label={STATUS[tab.status].label} color={STATUS[tab.status].color} />
          </Stack>
        }
      >
        {isOpen && (
          <>
            <Button color="error" onClick={() => setDialog("cancel")}>
              Cancelar comanda
            </Button>
            <Button variant="outlined" onClick={() => setDialog("edit")}>
              Editar
            </Button>
            <Button variant="outlined" component={NextLink} href={`/comandas/${tab.id}/lancar`}>
              Lançar itens
            </Button>
            <Button variant="contained" onClick={() => setDialog("close")} disabled={tab.activeItemCount === 0}>
              Fechar conta
            </Button>
          </>
        )}
        {tab.status === "CLOSED" && (
          <Button variant="outlined" onClick={() => setDialog("reopen")}>
            Reabrir
          </Button>
        )}
      </PageHeader>

      <Box sx={{ display: "grid", gap: 3, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 2fr) minmax(260px, 1fr)" } }}>
        <Paper sx={{ px: 2.5, py: 1 }}>
          {tab.items.length === 0 ? (
            <EmptyState>Nenhum item lançado.</EmptyState>
          ) : (
            <Stack divider={<Divider />}>
              {tab.items.map((item) => (
                <ItemRow key={item.id} item={item} onCancel={isOpen && !item.canceledAt ? () => setDialog(item) : undefined} />
              ))}
            </Stack>
          )}
        </Paper>
        <Stack spacing={3}>
          <Paper sx={{ p: 2.5 }}>
            <Stack spacing={0.5}>
              <Line label="Subtotal" cents={tab.totals.subtotalCents} />
              <Line label="Taxa de serviço" cents={tab.totals.serviceFeeCents} />
              <Line label="Total" cents={tab.totals.totalCents} strong />
            </Stack>
          </Paper>
          <Details tab={tab} />
        </Stack>
      </Box>

      {dialog === "edit" && <EditTabDialog tab={tab} onClose={close} />}
      {dialog === "close" && <CloseTabDialog tab={tab} onClose={close} />}
      {dialog === "cancel" && (
        <ReasonDialog title={`Cancelar comanda ${tab.number}`} submitLabel="Cancelar comanda" danger onClose={close} onConfirm={(reason) => run(api.POST("/tabs/{id}/cancel", { params: { path }, body: { reason } }))} />
      )}
      {dialog === "reopen" && (
        <ReasonDialog title={`Reabrir comanda ${tab.number}`} submitLabel="Reabrir" onClose={close} onConfirm={(reason) => run(api.POST("/tabs/{id}/reopen", { params: { path }, body: { reason } }))} />
      )}
      {dialog !== null && typeof dialog === "object" && (
        <ReasonDialog title={`Cancelar ${dialog.quantity}× ${dialog.productName}`} submitLabel="Cancelar item" danger onClose={close} onConfirm={(reason) => run(api.POST("/tabs/{id}/items/{itemId}/cancel", { params: { path: { ...path, itemId: dialog.id } }, body: { reason } }))} />
      )}
    </>
  );
}

function ItemRow({ item, onCancel }: { item: TabItem; onCancel?: () => void }) {
  const canceled = item.canceledAt !== null;
  const strike = canceled ? { textDecoration: "line-through", color: "text.secondary" } : {};
  return (
    <Stack direction="row" sx={{ py: 1.5, gap: 2, alignItems: "center" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={strike}>
          {item.quantity}× {item.productName}
        </Typography>
        {item.notes && <Typography variant="body2">{item.notes}</Typography>}
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {canceled ? `Cancelado por ${item.canceledBy?.name ?? "—"}: ${item.cancelReason}` : `Lançado por ${item.createdBy.name}`}
        </Typography>
      </Box>
      <Typography sx={{ ...strike, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{formatCents(item.totalCents)}</Typography>
      {onCancel && (
        <IconButton aria-label={`Cancelar item ${item.productName}`} edge="end" onClick={onCancel}>
          <RemoveCircleOutline />
        </IconButton>
      )}
    </Stack>
  );
}

function Details({ tab }: { tab: TabDetail }) {
  const timeZone = useRestaurant().data?.timezone;
  const when = (iso: string | null) => (iso && timeZone ? formatDateTime(iso, timeZone) : "");
  const rows: [string, string][] = [
    ["Mesa", tab.diningTable ? `Mesa ${tab.diningTable.number}` : "Sem mesa"],
    ["Cliente", tab.customerName ?? "—"],
    ["Aberta por", `${tab.openedBy.name} · ${when(tab.openedAt)}`],
  ];
  if (tab.reopenedAt) rows.push(["Reaberta por", `${tab.reopenedBy?.name ?? "—"} · ${when(tab.reopenedAt)} · ${tab.reopenReason}`]);
  if (tab.closedAt) rows.push([tab.status === "CANCELED" ? "Cancelada por" : "Fechada por", `${tab.closedBy?.name ?? "—"} · ${when(tab.closedAt)}`]);
  if (tab.cancelReason) rows.push(["Motivo", tab.cancelReason]);
  return (
    <Paper component="dl" sx={{ p: 2.5, m: 0 }}>
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ "& + &": { mt: 1.5 } }}>
          <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
            {label}
          </Typography>
          <Typography component="dd" sx={{ m: 0, overflowWrap: "anywhere" }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Paper>
  );
}
