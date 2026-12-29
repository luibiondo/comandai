import { niceMax } from "./daily-sales-chart";
test.each([[0, 100], [8580, 10000], [10000, 10000], [10001, 20000], [21000, 25000], [26000, 50000], [51000, 100000]])("escala %i -> %i", (value, top) => expect(niceMax(value)).toBe(top));
