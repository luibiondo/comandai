/**
 * Dia operacional (D15): a data de fechamento no fuso do restaurante, menos um dia
 * se a hora local for menor que a hora de corte. Só `Intl.DateTimeFormat`, sem
 * biblioteca de datas; vale também em fusos com horário de verão.
 */

const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timezone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timezone, formatter);
  }
  return formatter;
}

interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** Data e hora do relógio de parede do fuso no instante `ms`. */
function wallTime(ms: number, timezone: string): WallTime {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timezone).formatToParts(ms)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/** Hora de parede lida como se fosse UTC (ms). */
function wallAsUtc(w: WallTime): number {
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
}

/** Deslocamento do fuso (local − UTC, em ms) no instante `ms`. */
function offsetAt(ms: number, timezone: string): number {
  const whole = ms - (((ms % 1000) + 1000) % 1000);
  return wallAsUtc(wallTime(whole, timezone)) - whole;
}

function parseDate(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

function formatDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** `date` ("YYYY-MM-DD") mais `days` dias de calendário. */
export function addDays(date: string, days: number): string {
  const { year, month, day } = parseDate(date);
  return formatDate(Date.UTC(year, month - 1, day) + days * DAY_MS);
}

/** Dias de calendário de `from` até `to` (0 se iguais, negativo se `to` vem antes). */
export function daysBetween(from: string, to: string): number {
  const a = parseDate(from);
  const b = parseDate(to);
  return Math.round(
    (Date.UTC(b.year, b.month - 1, b.day) -
      Date.UTC(a.year, a.month - 1, a.day)) /
      DAY_MS,
  );
}

/**
 * Primeiro instante (UTC) do dia `date` com hora local ≥ `hour`.
 * - Hora repetida (fim do horário de verão): a primeira ocorrência.
 * - Hora inexistente (início do horário de verão): o instante em que o relógio
 *   pula, que é o primeiro com hora local ≥ `hour`.
 */
function startOfLocalHour(date: string, hour: number, timezone: string): Date {
  const { year, month, day } = parseDate(date);
  const target = Date.UTC(year, month - 1, day, hour);
  // Nenhum fuso muda de deslocamento duas vezes em 48 h: os deslocamentos de um dia
  // antes e um dia depois cobrem as duas leituras possíveis da hora pedida.
  const before = offsetAt(target - DAY_MS, timezone);
  const after = offsetAt(target + DAY_MS, timezone);
  const candidates = [target - before, target - after];
  const exact = candidates.filter(
    (ms) => wallAsUtc(wallTime(ms, timezone)) === target,
  );
  if (exact.length > 0) return new Date(Math.min(...exact));
  // Buraco do horário de verão: `target − before` é o instante do salto.
  return new Date(target - before);
}

/** Dia operacional ("YYYY-MM-DD") de um fechamento em `closedAt`. */
export function businessDayOf(
  closedAt: Date,
  timezone: string,
  cutoffHour: number,
): string {
  const w = wallTime(closedAt.getTime(), timezone);
  const date = formatDate(Date.UTC(w.year, w.month - 1, w.day));
  return w.hour < cutoffHour ? addDays(date, -1) : date;
}

/**
 * Intervalo UTC dos dias operacionais `from..to` (inclusivos): de `from` na hora de
 * corte até `to + 1` na hora de corte, no fuso do restaurante. `end` é exclusivo.
 */
export function businessDayRange(
  from: string,
  to: string,
  timezone: string,
  cutoffHour: number,
): { start: Date; end: Date } {
  return {
    start: startOfLocalHour(from, cutoffHour, timezone),
    end: startOfLocalHour(addDays(to, 1), cutoffHour, timezone),
  };
}
