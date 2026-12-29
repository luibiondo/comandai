"use client";

import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { Restaurant, SalesReport } from "@/api/types";
import { DataTable } from "@/components/data-table";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { isValidPeriod, PeriodPicker, type Period } from "@/components/period-picker";
import { useRestaurant } from "@/features/settings/use-restaurant";
import { api, unwrap } from "@/lib/api-client";
import { formatDay, operationalToday } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { DailySalesChart } from "./daily-sales-chart";

export function ReportPage() {
  const restaurant = useRestaurant();
  return (
    <>
      <PageHeader title="Vendas" />
      <QueryView query={restaurant}>{(data) => <Report restaurant={data} />}</QueryView>
    </>
  );
}

function Report({ restaurant }: { restaurant: Restaurant }) {
  const today = operationalToday(restaurant.timezone, restaurant.dayCutoffHour);
  const [period, setPeriod] = useState<Period>({ from: today, to: today });
  const report = useQuery({
    queryKey: ["sales", period],
    enabled: isValidPeriod(period),
    queryFn: () => unwrap(api.GET("/reports/sales", { params: { query: period } })),
    placeholderData: keepPreviousData,
  });
  return (
    <Stack spacing={3}>
      <PeriodPicker today={today} value={period} onChange={setPeriod} />
      {isValidPeriod(period) && (
        <Box sx={{ opacity: report.isPlaceholderData ? 0.5 : 1 }}>
          <QueryView query={report}>{(data) => <Results report={data} />}</QueryView>
        </Box>
      )}
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {restaurant.dayCutoffHour > 0 && `Comandas fechadas antes das ${restaurant.dayCutoffHour}h contam no dia anterior. `}
        Cada venda conta no dia em que a comanda foi fechada.
      </Typography>
    </Stack>
  );
}

function Results({ report }: { report: SalesReport }) {
  const { totals, byDay, byProduct, byEmployee } = report;
  if (totals.tabCount === 0) return <EmptyState>Nenhuma venda no período.</EmptyState>;
  return (
    <Stack spacing={4}>
      <Paper component="dl" sx={{ m: 0, p: 2.5, display: "flex", flexWrap: "wrap", gap: 4 }}>
        <Figure label="Total vendido" value={formatCents(totals.totalCents)} strong />
        <Figure label="Consumo" value={formatCents(totals.subtotalCents)} />
        <Figure label="Taxa de serviço" value={formatCents(totals.serviceFeeCents)} />
        <Figure label="Comandas" value={String(totals.tabCount)} />
        <Figure label="Média por comanda" value={formatCents(totals.averageTicketCents)} />
      </Paper>
      {byDay.length > 1 && (
        <Section title="Por dia">
          <Paper sx={{ p: 2.5, mb: 2 }}>
            <DailySalesChart days={byDay} />
          </Paper>
          <DataTable
            label="Vendas por dia"
            rows={byDay}
            rowKey={(day) => day.date}
            columns={[
              { header: "Dia", render: (day) => formatDay(day.date) },
              { header: "Comandas", numeric: true, render: (day) => day.tabCount },
              { header: "Total", numeric: true, render: (day) => formatCents(day.totalCents) },
            ]}
          />
        </Section>
      )}
      <Box sx={{ display: "grid", gap: 4, alignItems: "start", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" } }}>
        <Section title="Por produto">
          <DataTable
            label="Vendas por produto"
            rows={byProduct}
            rowKey={(product) => product.productId}
            columns={[
              { header: "Produto", render: (product) => product.productName },
              { header: "Qtd.", numeric: true, render: (product) => product.quantity },
              { header: "Consumo", numeric: true, render: (product) => formatCents(product.totalCents) },
            ]}
          />
        </Section>
        <Section title="Por garçom">
          <DataTable
            label="Vendas por garçom"
            rows={byEmployee}
            rowKey={(row) => row.user.id}
            columns={[
              { header: "Nome", render: (row) => row.user.name },
              { header: "Itens lançados", numeric: true, render: (row) => row.itemQuantity },
              { header: "Consumo", numeric: true, render: (row) => formatCents(row.itemsTotalCents) },
              { header: "Contas fechadas", numeric: true, render: (row) => row.tabsClosed },
            ]}
          />
        </Section>
      </Box>
    </Stack>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section">
      <Typography variant="h2" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function Figure({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <Typography component="dt" variant="body2" sx={{ color: "text.secondary" }}>
        {label}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontSize: "1.375rem", fontWeight: strong ? 700 : 500 }}>
        {value}
      </Typography>
    </div>
  );
}
