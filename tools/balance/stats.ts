export const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
export const mean = (values: readonly number[]): number => sum(values) / Math.max(1, values.length);

export function quantile(values: readonly number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
}

/** Of a 95% interval. */
const Z = 1.96;

/** How far a measured average may be off, 95% of the time. */
export function meanError(values: readonly number[]): number {
  if (values.length < 2) return Infinity;
  const middle = mean(values);
  const variance = sum(values.map((v) => (v - middle) ** 2)) / (values.length - 1);
  return Z * Math.sqrt(variance / values.length);
}

/** The same for a share of `n` runs. Wilson's interval, which stays honest near 0 and 1. */
export function shareError(share: number, n: number): number {
  if (n === 0) return 1;
  return (Z / (1 + (Z * Z) / n)) * Math.sqrt((share * (1 - share)) / n + (Z * Z) / (4 * n * n));
}

export const pct = (share: number): string => `${Math.round(share * 100)}%`;
export const signed = (value: number, digits = 0): string => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;
/** `62%±7` */
export const sharePm = (hits: readonly boolean[]): string => {
  const share = mean(hits.map(Number));
  return `${pct(share)}±${Math.round(shareError(share, hits.length) * 100)}`;
};
export const meanPm = (values: readonly number[], digits = 1): string => `${mean(values).toFixed(digits)}±${meanError(values).toFixed(digits)}`;

/** Lines columns up: numbers to the right, the first column and anything wordy to the left. */
export function columns(widths: readonly number[], cells: readonly string[]): string {
  return cells.map((cell, i) => (widths[i]! < 0 ? cell.padEnd(-widths[i]!) : cell.padStart(widths[i]!))).join('  ').trimEnd();
}
