import type { Rng } from '../sim/rng';

/** Normally distributed scheduling delay, clamped to ≥ `minMs`. */
export function sampleNormalPositive(
  rng: Rng,
  meanMs: number,
  stdMs: number,
  minMs: number,
): number {
  return Math.max(minMs, rng.normal(meanMs, stdMs));
}
