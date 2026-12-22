import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/sim/rng';

function sequence(seed: number, n = 50): number[] {
  const rng = new Rng(seed);
  return Array.from({ length: n }, () => rng.next());
}

describe('Rng', () => {
  it('repeats exactly for the same seed and differs for another', () => {
    expect(sequence(42)).toEqual(sequence(42));
    expect(sequence(42)).not.toEqual(sequence(43));
  });

  it('keeps its sequence stable between versions', () => {
    expect(sequence(1, 3)).toEqual([0.6270739405881613, 0.002735721180215478, 0.5274470399599522]);
  });

  it('stays in [0, 1) and is roughly uniform', () => {
    const values = sequence(7, 20_000);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    expect(values.reduce((a, b) => a + b, 0) / values.length).toBeCloseTo(0.5, 1);
  });

  it('int covers both ends and nothing outside', () => {
    const rng = new Rng(3);
    const seen = new Set(Array.from({ length: 500 }, () => rng.int(-1, 2)));
    expect([...seen].sort((a, b) => a - b)).toEqual([-1, 0, 1, 2]);
  });

  it('float respects its range', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 500; i++) {
      const v = rng.float(5, 8);
      expect(v).toBeGreaterThanOrEqual(5);
      expect(v).toBeLessThan(8);
    }
  });

  it('chance handles certain and impossible', () => {
    const rng = new Rng(1);
    for (let i = 0; i < 100; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
    }
  });

  it('shuffle returns a permutation, deterministically, without touching the input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = new Rng(5).shuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...out].sort()).toEqual(input);
    expect(new Rng(5).shuffle(input)).toEqual(out);
  });

  it('pick reaches every item and rejects an empty list', () => {
    const rng = new Rng(11);
    const seen = new Set(Array.from({ length: 200 }, () => rng.pick(['a', 'b', 'c'])));
    expect(seen.size).toBe(3);
    expect(() => rng.pick([])).toThrow();
  });

  it('normal has about the right mean and spread', () => {
    const rng = new Rng(13);
    const n = 20_000;
    const values = Array.from({ length: n }, () => rng.normal(10, 5));
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const std = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
    expect(values.every(Number.isFinite)).toBe(true);
    expect(mean).toBeCloseTo(10, 0);
    expect(std).toBeCloseTo(5, 0);
  });
});
