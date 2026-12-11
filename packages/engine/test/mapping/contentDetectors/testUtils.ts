export function makeColumn(
  length: number,
  makeValue: (index: number) => string,
): string[] {
  return Array.from({ length }, (_, index) => makeValue(index));
}
