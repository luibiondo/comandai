import { lowestFreeNumber } from './tab-numbers.js';

describe('lowestFreeNumber', () => {
  it('sem comandas abertas começa em 1', () => {
    expect(lowestFreeNumber([])).toBe(1);
  });

  it('preenche o primeiro buraco', () => {
    expect(lowestFreeNumber([1, 2, 4])).toBe(3);
  });

  it('usa o 1 quando ele está livre', () => {
    expect(lowestFreeNumber([2, 3])).toBe(1);
  });

  it('sem buraco, usa o seguinte ao maior', () => {
    expect(lowestFreeNumber([1, 2, 3])).toBe(4);
  });

  it('não depende da ordem nem de repetições', () => {
    expect(lowestFreeNumber([3, 1, 1, 2])).toBe(4);
  });
});
