"use client";

import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { SalesReport } from "@/api/types";
import { formatDay } from "@/lib/dates";
import { formatCents } from "@/lib/money";

const HEIGHT = 180;

/** Topo "redondo" da escala (1, 2, 2,5 ou 5 vezes uma potência de 10), em centavos. */
export function niceMax(cents: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(cents, 100)));
  return [1, 2, 2.5, 5, 10].map((step) => step * power).find((top) => top >= cents)!;
}

/** Total por dia. A tabela logo abaixo traz os mesmos números para leitor de tela. */
export function DailySalesChart({ days }: { days: SalesReport["byDay"] }) {
  const top = niceMax(Math.max(...days.map((day) => day.totalCents)));
  const labelEvery = Math.ceil(days.length / 8);
  return (
    <Box aria-hidden sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 1.5 }}>
      {/* Cada rótulo fica centrado na sua linha; o invisível só reserva a largura da coluna. */}
      <Box sx={{ position: "relative", height: HEIGHT, textAlign: "right" }}>
        <Typography variant="caption" sx={{ visibility: "hidden" }}>
          {formatCents(top)}
        </Typography>
        {[0, 0.5, 1].map((fromTop) => (
          <Typography key={fromTop} variant="caption" sx={{ position: "absolute", right: 0, top: `${fromTop * 100}%`, transform: "translateY(-50%)", color: "text.secondary", whiteSpace: "nowrap" }}>
            {formatCents(top * (1 - fromTop))}
          </Typography>
        ))}
      </Box>
      <Box sx={{ position: "relative", height: HEIGHT, display: "flex" }}>
        {[0, 50, 100].map((position) => (
          <Box key={position} sx={{ position: "absolute", left: 0, right: 0, top: `${position}%`, borderTop: 1, borderColor: "divider" }} />
        ))}
        {days.map((day) => (
          <Tooltip key={day.date} title={`${formatDay(day.date)}: ${formatCents(day.totalCents)}`} placement="top" disableInteractive>
            <Box sx={{ flex: 1, position: "relative", px: "1px", display: "flex", alignItems: "flex-end", justifyContent: "center", "&:hover > div": { bgcolor: "primary.dark" } }}>
              <Box sx={{ width: "100%", maxWidth: 24, height: `${(day.totalCents / top) * 100}%`, bgcolor: "primary.main", borderRadius: "4px 4px 0 0" }} />
            </Box>
          </Tooltip>
        ))}
      </Box>
      <span />
      <Box sx={{ display: "flex", mt: 0.5 }}>
        {days.map((day, index) => (
          <Box key={day.date} sx={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "center" }}>
            {index % labelEvery === 0 && (
              <Typography variant="caption" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
                {formatDay(day.date).slice(0, 5)}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
