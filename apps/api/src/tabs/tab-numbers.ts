/** Menor inteiro ≥ 1 que não está em `used` (números das comandas abertas). */
export function lowestFreeNumber(used: number[]): number {
  const taken = new Set(used);
  let number = 1;
  while (taken.has(number)) number++;
  return number;
}
