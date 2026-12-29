import { formatCents, parseMoney } from "./money";

const plain = (s: string) => s.replace(/\u00a0/g, " ");

test("formata centavos em reais", () => {
  expect(plain(formatCents(8580))).toBe("R$ 85,80");
  expect(plain(formatCents(0))).toBe("R$ 0,00");
  expect(plain(formatCents(123456789))).toBe("R$ 1.234.567,89");
});

test.each([
  ["12,50", 1250],
  ["12", 1200],
  ["12,5", 1250],
  ["1.234,56", 123456],
  ["R$ 8,00", 800],
  ["0", 0],
  ["19,99", 1999],
])("lê %s", (text, cents) => expect(parseMoney(text)).toBe(cents));

test.each(["", "abc", "-5", "12,345", "1,2,3", "12.50", "1.23,00"])(
  "recusa %s",
  (text) => expect(parseMoney(text)).toBeNull(),
);
