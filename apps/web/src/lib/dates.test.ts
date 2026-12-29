import { addDays, dayStart, formatDateTime, formatDay, formatElapsed, operationalToday, startOfMonth } from "./dates";

const SP = "America/Sao_Paulo"; // UTC-3
test("dia operacional vira na hora de corte, no fuso do restaurante", () => {
  expect(operationalToday(SP, 5, new Date("2026-03-10T07:59:59Z"))).toBe("2026-03-09"); // 04:59
  expect(operationalToday(SP, 5, new Date("2026-03-10T08:00:00Z"))).toBe("2026-03-10"); // 05:00
  expect(operationalToday(SP, 0, new Date("2026-03-10T02:59:00Z"))).toBe("2026-03-09"); // 23:59
  expect(operationalToday("Asia/Tokyo", 5, new Date("2026-03-10T07:59:59Z"))).toBe("2026-03-10");
  expect(operationalToday(SP, 5, new Date("2026-03-01T06:00:00Z"))).toBe("2026-02-28");
});
test("conta dias no calendário", () => {
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(startOfMonth("2026-03-17")).toBe("2026-03-01");
});
test("mostra no fuso do restaurante", () => {
  expect(formatDateTime("2026-03-10T02:30:00Z", SP)).toBe("09/03/2026, 23:30");
  expect(formatDay("2026-03-09")).toBe("09/03/2026");
});
test("tempo aberta", () => {
  const at = Date.parse("2026-03-10T12:00:00Z");
  const since = (min: number) => formatElapsed(new Date(at - min * 60_000).toISOString(), at);
  expect([since(0), since(5), since(60), since(125), since(-3)]).toEqual(["agora", "5 min", "1 h", "2 h 05 min", "agora"]);
  expect(since(60 * 50)).toBe("2 d 2 h");
});
test("início do dia operacional como instante", () => {
  expect(dayStart("2026-03-10", SP, 5)).toBe("2026-03-10T08:00:00.000Z");
  expect(dayStart("2026-03-10", "Asia/Tokyo", 0)).toBe("2026-03-09T15:00:00.000Z");
  // Nova York entra no horário de verão em 08/03/2026 às 2h.
  expect(dayStart("2026-03-08", "America/New_York", 0)).toBe("2026-03-08T05:00:00.000Z");
  expect(dayStart("2026-03-08", "America/New_York", 5)).toBe("2026-03-08T09:00:00.000Z");
  expect(dayStart("2026-03-09", "America/New_York", 0)).toBe("2026-03-09T04:00:00.000Z");
});
