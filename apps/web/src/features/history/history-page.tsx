"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useInfiniteQuery } from "@tanstack/react-query";
import NextLink from "next/link";
import { useState } from "react";
import type { Restaurant } from "@/api/types";
import { DataTable } from "@/components/data-table";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { isValidPeriod, PeriodPicker, type Period } from "@/components/period-picker";
import { useRestaurant } from "@/features/settings/use-restaurant";
import { api, unwrap } from "@/lib/api-client";
import { addDays, dayStart, formatDateTime, operationalToday } from "@/lib/dates";
import { formatCents } from "@/lib/money";

export function HistoryPage() {
  const restaurant = useRestaurant();
  return (
    <>
      <PageHeader title="Histórico de comandas" />
      <QueryView query={restaurant}>{(data) => <History restaurant={data} />}</QueryView>
    </>
  );
}

function History({ restaurant }: { restaurant: Restaurant }) {
  const { timezone, dayCutoffHour } = restaurant;
  const today = operationalToday(timezone, dayCutoffHour);
  const [period, setPeriod] = useState<Period>({ from: today, to: today });
  const [status, setStatus] = useState<"CLOSED" | "CANCELED">("CLOSED");
  const [number, setNumber] = useState("");
  const validNumber = /^[1-9]\d{0,3}$/.test(number.trim()) ? Number(number) : undefined;

  const tabs = useInfiniteQuery({
    queryKey: ["tabs", "history", status, period, validNumber, timezone, dayCutoffHour],
    enabled: isValidPeriod(period),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET("/tabs", {
          params: {
            query: {
              status,
              number: validNumber,
              cursor: pageParam,
              closedFrom: dayStart(period.from, timezone, dayCutoffHour),
              closedTo: dayStart(addDays(period.to, 1), timezone, dayCutoffHour),
            },
          },
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ gap: 2, flexWrap: "wrap" }}>
        <PeriodPicker today={today} value={period} onChange={setPeriod} />
        <TextField select label="Situação" value={status} onChange={(event) => setStatus(event.target.value as typeof status)} sx={{ width: 150 }}>
          <MenuItem value="CLOSED">Fechadas</MenuItem>
          <MenuItem value="CANCELED">Canceladas</MenuItem>
        </TextField>
        <TextField label="Número" value={number} onChange={(event) => setNumber(event.target.value)} sx={{ width: 110 }} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
      </Stack>
      {isValidPeriod(period) && (
        <Box>
          <QueryView query={tabs}>
            {({ pages }) => {
              const rows = pages.flatMap((page) => page.items);
              if (rows.length === 0) return <EmptyState>Nenhuma comanda no período.</EmptyState>;
              return (
                <DataTable
                  label="Comandas"
                  rows={rows}
                  rowKey={(tab) => tab.id}
                  columns={[
                    {
                      header: "Comanda",
                      render: (tab) => (
                        <Link component={NextLink} href={`/comandas/${tab.id}`}>
                          Comanda {tab.number}
                        </Link>
                      ),
                    },
                    { header: "Mesa", render: (tab) => (tab.diningTable ? `Mesa ${tab.diningTable.number}` : "Sem mesa") },
                    { header: "Cliente", render: (tab) => tab.customerName ?? "—" },
                    { header: status === "CLOSED" ? "Fechada em" : "Cancelada em", render: (tab) => (tab.closedAt ? formatDateTime(tab.closedAt, timezone) : "—") },
                    { header: "Total", numeric: true, render: (tab) => formatCents(tab.totals.totalCents) },
                  ]}
                />
              );
            }}
          </QueryView>
          {tabs.hasNextPage && (
            <Button sx={{ mt: 2 }} disabled={tabs.isFetchingNextPage} onClick={() => void tabs.fetchNextPage()}>
              Carregar mais
            </Button>
          )}
        </Box>
      )}
    </Stack>
  );
}
