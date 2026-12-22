import { describe, expect, it } from 'vitest';
import { applyFlatArmor, rollProjectileDamage } from '../../src/game/combat/damage';
import { Rng } from '../../src/sim/rng';

describe('damage helpers', () => {
  it('flat armor floors and never goes below 1', () => {
    expect(applyFlatArmor(22, 10)).toBe(12);
    expect(applyFlatArmor(10.9, 0)).toBe(10);
    expect(applyFlatArmor(5, 50)).toBe(1);
  });

  it('crits multiply and round; without one the base is untouched', () => {
    const rng = new Rng(1);
    expect(rollProjectileDamage(rng, 7, 1, 1.85)).toBe(13);
    expect(rollProjectileDamage(rng, 7, 0, 1.85)).toBe(7);
  });

  it('crits at about the given rate', () => {
    const rng = new Rng(2);
    let crits = 0;
    for (let i = 0; i < 10_000; i++) crits += rollProjectileDamage(rng, 1, 0.1, 2) - 1;
    expect(crits / 10_000).toBeCloseTo(0.1, 1);
  });
});
