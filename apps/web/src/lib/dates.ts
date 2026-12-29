/**
 * Datas de calendário são textos `YYYY-MM-DD` no fuso do restaurante. Nunca use
 * o fuso do navegador: quem abre o portal pode estar em outro.
 */
const HOUR = 3_600_000;

/** Relógio de parede no fuso, representado como se fosse UTC (em ms). */
function wallClock(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Dia operacional de agora: antes da hora de corte ainda é o dia anterior. */
export function operationalToday(timeZone: string, cutoffHour: number, now = new Date()): string {
  return isoDay(wallClock(now.getTime(), timeZone) - cutoffHour * HOUR);
}

export function addDays(day: string, amount: number): string {
  return isoDay(Date.parse(`${day}T00:00:00Z`) + amount * 24 * HOUR);
}

export const startOfMonth = (day: string): string => `${day.slice(0, 7)}-01`;

/** Instante em que o dia operacional começa, em ISO UTC. */
export function dayStart(day: string, timeZone: string, cutoffHour: number): string {
  const wall = Date.parse(`${day}T00:00:00Z`) + cutoffHour * HOUR;
  // O deslocamento do fuso depende do próprio instante; a segunda volta acerta perto do horário de verão.
  let at = wall - (wallClock(wall, timeZone) - wall);
  at = wall - (wallClock(at, timeZone) - at);
  return new Date(at).toISOString();
}

export function formatDay(day: string): string {
  return day.split("-").reverse().join("/");
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
}

/** Há quanto tempo, de forma curta: "5 min", "2 h 05 min", "2 d 2 h". */
export function formatElapsed(since: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(since)) / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return `${Math.floor(hours / 24)} d ${hours % 24} h`;
  const rest = minutes % 60;
  return rest ? `${hours} h ${String(rest).padStart(2, "0")} min` : `${hours} h`;
}
