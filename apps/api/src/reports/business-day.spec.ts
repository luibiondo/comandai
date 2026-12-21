import {
  addDays,
  businessDayOf,
  businessDayRange,
  daysBetween,
} from './business-day.js';

const SP = 'America/Sao_Paulo';
const NY = 'America/New_York';
const LISBON = 'Europe/Lisbon';

const at = (iso: string) => new Date(iso);
const iso = (range: { start: Date; end: Date }) => ({
  start: range.start.toISOString(),
  end: range.end.toISOString(),
});

describe('businessDayOf', () => {
  it('01:30 em São Paulo com corte às 5 conta no dia anterior', () => {
    expect(businessDayOf(at('2026-12-10T04:30:00Z'), SP, 5)).toBe('2026-12-09');
  });

  it('06:00 em São Paulo conta no próprio dia', () => {
    expect(businessDayOf(at('2026-12-10T09:00:00Z'), SP, 5)).toBe('2026-12-10');
  });

  it('exatamente na hora de corte já é o dia novo', () => {
    expect(businessDayOf(at('2026-12-10T08:00:00Z'), SP, 5)).toBe('2026-12-10');
    expect(businessDayOf(at('2026-12-10T07:59:59.999Z'), SP, 5)).toBe(
      '2026-12-09',
    );
  });

  it('corte 0 vira o dia à meia-noite local', () => {
    expect(businessDayOf(at('2026-12-10T02:59:59Z'), SP, 0)).toBe('2026-12-09');
    expect(businessDayOf(at('2026-12-10T03:00:00Z'), SP, 0)).toBe('2026-12-10');
  });

  it('volta o mês e o ano quando a madrugada é do dia 1º', () => {
    expect(businessDayOf(at('2027-01-01T05:00:00Z'), SP, 5)).toBe('2026-12-31');
    expect(businessDayOf(at('2026-03-01T05:00:00Z'), SP, 5)).toBe('2026-02-28');
  });

  it('usa o fuso informado (UTC)', () => {
    expect(businessDayOf(at('2026-12-10T04:30:00Z'), 'UTC', 5)).toBe(
      '2026-12-09',
    );
    expect(businessDayOf(at('2026-12-10T05:00:00Z'), 'UTC', 5)).toBe(
      '2026-12-10',
    );
  });
});

describe('businessDayRange', () => {
  it('um dia em São Paulo, corte 5: 08:00Z até 08:00Z do dia seguinte', () => {
    expect(iso(businessDayRange('2026-12-10', '2026-12-10', SP, 5))).toEqual({
      start: '2026-12-10T08:00:00.000Z',
      end: '2026-12-11T08:00:00.000Z',
    });
  });

  it('período de vários dias, corte 0', () => {
    expect(iso(businessDayRange('2026-12-01', '2026-12-31', SP, 0))).toEqual({
      start: '2026-12-01T03:00:00.000Z',
      end: '2027-01-01T03:00:00.000Z',
    });
  });

  it('São Paulo em 2018: horário de verão começava à meia-noite (00:00 não existiu)', () => {
    // 2018-11-04 00:00 BRT pulou para 01:00 BRST (= 03:00Z).
    expect(iso(businessDayRange('2018-11-04', '2018-11-04', SP, 0))).toEqual({
      start: '2018-11-04T03:00:00.000Z',
      end: '2018-11-05T02:00:00.000Z',
    });
    expect(businessDayOf(at('2018-11-04T02:59:59Z'), SP, 0)).toBe('2018-11-03');
    expect(businessDayOf(at('2018-11-04T03:00:00Z'), SP, 0)).toBe('2018-11-04');
  });

  describe('Nova York (horário de verão)', () => {
    it('início do horário de verão: o dia operacional tem 23 horas', () => {
      // 2026-03-08 02:00 EST pula para 03:00 EDT; com corte às 5, o salto cai no dia 7.
      expect(iso(businessDayRange('2026-03-07', '2026-03-07', NY, 5))).toEqual({
        start: '2026-03-07T10:00:00.000Z', // 05:00 EST
        end: '2026-03-08T09:00:00.000Z', // 05:00 EDT
      });
    });

    it('corte dentro do buraco: o dia começa quando o relógio volta a andar', () => {
      // 02:00 não existe em 2026-03-08; o primeiro instante com hora ≥ 2 é 03:00 EDT = 07:00Z.
      const range = businessDayRange('2026-03-08', '2026-03-08', NY, 2);
      expect(iso(range)).toEqual({
        start: '2026-03-08T07:00:00.000Z',
        end: '2026-03-09T06:00:00.000Z',
      });
      expect(businessDayOf(at('2026-03-08T06:59:59Z'), NY, 2)).toBe(
        '2026-03-07',
      );
      expect(businessDayOf(range.start, NY, 2)).toBe('2026-03-08');
    });

    it('fim do horário de verão: o dia operacional tem 25 horas', () => {
      // 2026-11-01 02:00 EDT volta para 01:00 EST; com corte às 5, a hora extra cai no dia 31.
      expect(iso(businessDayRange('2026-10-31', '2026-10-31', NY, 5))).toEqual({
        start: '2026-10-31T09:00:00.000Z', // 05:00 EDT
        end: '2026-11-01T10:00:00.000Z', // 05:00 EST
      });
      expect(iso(businessDayRange('2026-11-01', '2026-11-01', NY, 5))).toEqual({
        start: '2026-11-01T10:00:00.000Z',
        end: '2026-11-02T10:00:00.000Z',
      });
    });

    it('corte na hora repetida: o dia começa na primeira 01:00', () => {
      // 01:00 acontece duas vezes em 2026-11-01: 05:00Z (EDT) e 06:00Z (EST).
      const range = businessDayRange('2026-11-01', '2026-11-01', NY, 1);
      expect(range.start.toISOString()).toBe('2026-11-01T05:00:00.000Z');
      expect(businessDayOf(at('2026-11-01T04:59:59Z'), NY, 1)).toBe(
        '2026-10-31',
      );
      expect(businessDayOf(at('2026-11-01T05:30:00Z'), NY, 1)).toBe(
        '2026-11-01',
      );
      expect(businessDayOf(at('2026-11-01T06:30:00Z'), NY, 1)).toBe(
        '2026-11-01',
      );
    });
  });

  it('Lisboa: início do horário de verão com corte na hora pulada', () => {
    // 2026-03-29 01:00 WET pula para 02:00 WEST (= 01:00Z).
    expect(
      iso(businessDayRange('2026-03-29', '2026-03-29', LISBON, 1)),
    ).toEqual({
      start: '2026-03-29T01:00:00.000Z',
      end: '2026-03-30T00:00:00.000Z',
    });
    expect(businessDayOf(at('2026-03-29T00:59:59Z'), LISBON, 1)).toBe(
      '2026-03-28',
    );
  });

  it('bate com businessDayOf em cada hora de um ano em fuso com horário de verão', () => {
    // Cada hora (no meio, :30) de 2026, nos fusos e cortes que caem perto das viradas.
    const failures: string[] = [];
    const t0 = Date.parse('2026-01-01T00:00:00Z');
    for (const tz of [NY, LISBON, SP]) {
      for (const cutoff of [0, 1, 2, 5]) {
        const ranges = new Map<string, { start: Date; end: Date }>();
        for (let h = 0; h < 365 * 24; h += 1) {
          const t = new Date(t0 + h * 3_600_000 + 1_800_000);
          const day = businessDayOf(t, tz, cutoff);
          let range = ranges.get(day);
          if (!range) {
            range = businessDayRange(day, day, tz, cutoff);
            ranges.set(day, range);
          }
          if (!(range.start <= t && t < range.end)) {
            failures.push(`${tz} ${cutoff} ${t.toISOString()} → ${day}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });
});

describe('addDays / daysBetween', () => {
  it('soma dias no calendário', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('conta os dias entre duas datas', () => {
    expect(daysBetween('2026-12-10', '2026-12-10')).toBe(0);
    expect(daysBetween('2026-01-01', '2026-12-31')).toBe(364);
    expect(daysBetween('2026-12-10', '2026-12-09')).toBe(-1);
  });
});
