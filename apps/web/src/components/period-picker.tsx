"use client";

import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { addDays, startOfMonth } from "@/lib/dates";

export type Period = { from: string; to: string };

const isDay = (text: string) => /^[12]\d{3}-\d{2}-\d{2}$/.test(text);

/** Dá para consultar? O campo de data passa por valores incompletos enquanto se digita. */
export const isValidPeriod = ({ from, to }: Period) => isDay(from) && isDay(to) && from <= to;

/** `today` é o dia operacional do restaurante. */
export function PeriodPicker({ today, value, onChange }: { today: string; value: Period; onChange: (period: Period) => void }) {
  const presets: [string, Period][] = [
    ["Hoje", { from: today, to: today }],
    ["Ontem", { from: addDays(today, -1), to: addDays(today, -1) }],
    ["7 dias", { from: addDays(today, -6), to: today }],
    ["Este mês", { from: startOfMonth(today), to: today }],
  ];
  const selected = presets.find(([, period]) => period.from === value.from && period.to === value.to)?.[0] ?? null;
  const invalid = isDay(value.from) && isDay(value.to) && value.from > value.to;
  return (
    <Stack direction="row" sx={{ gap: 2, flexWrap: "wrap", alignItems: "flex-start" }}>
      <ToggleButtonGroup exclusive size="small" value={selected} aria-label="Período" onChange={(_, label) => { const preset = presets.find(([name]) => name === label); if (preset) onChange(preset[1]); }}>
        {presets.map(([label]) => (
          <ToggleButton key={label} value={label} sx={{ px: 1.5, textTransform: "none" }}>
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {(["from", "to"] as const).map((key) => (
        <TextField key={key} type="date" label={key === "from" ? "De" : "Até"} value={value[key]} onChange={(event) => onChange({ ...value, [key]: event.target.value })} error={invalid} helperText={invalid && key === "to" ? "Use uma data igual ou depois do início." : undefined} sx={{ width: 170 }} slotProps={{ inputLabel: { shrink: true } }} />
      ))}
    </Stack>
  );
}
