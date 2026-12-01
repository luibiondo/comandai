import { computeTotals, subtotalCents } from './tab-totals.js';

describe('subtotalCents', () => {
  it('ignora itens cancelados', () => {
    expect(
      subtotalCents([
        { quantity: 2, unitPriceCents: 700, canceledAt: null },
        { quantity: 1, unitPriceCents: 5800, canceledAt: new Date() },
      ]),
    ).toBe(1400);
  });
});

describe('computeTotals', () => {
  it('arredonda meio centavo para cima', () => {
    expect(computeTotals(1005, 10)).toEqual({
      subtotalCents: 1005,
      serviceFeeCents: 101,
      totalCents: 1106,
    });
  });

  it('arredonda para baixo abaixo de meio centavo', () => {
    expect(computeTotals(1004, 10).serviceFeeCents).toBe(100);
  });

  it('taxa 0%', () => {
    expect(computeTotals(1000, 0).serviceFeeCents).toBe(0);
  });

  it('taxa dispensada zera o valor', () => {
    expect(computeTotals(1000, 10, false)).toEqual({
      subtotalCents: 1000,
      serviceFeeCents: 0,
      totalCents: 1000,
    });
  });
});
