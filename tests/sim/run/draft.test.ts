import { describe, expect, it } from 'vitest';
import { ALL_POWER_IDS, POWERS, POWER_TIERS } from '../../../src/sim/content/powers';
import { Rng } from '../../../src/sim/rng';
import { dealCards } from '../../../src/sim/run/draft';
import { PowerBook } from '../../../src/sim/run/PowerBook';

const seeds = Array.from({ length: 200 }, (_, i) => new Rng(i));

describe('power book', () => {
  it('starts powers at the first level, raises owned ones to 3 and respects the slots', () => {
    const book = new PowerBook(3, 2);
    for (const id of ['recruiter', 'tesla_coil', 'war_drums', 'mortar_crew'] as const) book.take(id);
    expect(book.owned).toEqual(['recruiter', 'tesla_coil', 'war_drums']);
    expect(book.level('recruiter')).toBe(2);
    book.take('recruiter');
    book.take('recruiter');
    expect(book.level('recruiter')).toBe(3);
    expect(book.tier('recruiter')).toBe(POWER_TIERS.recruiter[2]);
    expect(book.tier('mortar_crew')).toBeNull();
  });

  it('every power has three levels and three texts', () => {
    for (const id of ALL_POWER_IDS) {
      expect(POWER_TIERS[id], id).toHaveLength(3);
      expect(new Set(POWERS[id].effect).size, id).toBe(3);
    }
  });
});

describe('cards', () => {
  it('are three different powers, all of which can be taken', () => {
    const book = new PowerBook(3, 2);
    book.take('recruiter');
    for (const rng of seeds) {
      const cards = dealCards(book, rng, 0.7);
      expect(new Set(cards.map((c) => c.id)).size).toBe(3);
      expect(cards.every((c) => c.kind === 'power' && book.canTake(c.id) && c.toLevel > c.fromLevel)).toBe(true);
    }
  });

  it('usually include an upgrade once something is owned, and never two', () => {
    const book = new PowerBook(3, 2);
    book.take('recruiter');
    book.take('war_drums');
    const upgrades = seeds.map(
      (rng) => dealCards(book, rng, 0.7).filter((c) => c.kind === 'power' && c.fromLevel > 0).length,
    );
    const withOne = upgrades.filter((n) => n === 1).length;
    expect(withOne).toBeGreaterThan(110);
    expect(withOne).toBeLessThan(170);
    expect(Math.max(...upgrades)).toBe(1);
  });

  it('only upgrade when the slots are full, and fall back to boosts when nothing is left', () => {
    const book = new PowerBook(3, 2);
    for (const id of ['recruiter', 'war_drums', 'last_stand'] as const) book.take(id);
    expect(dealCards(book, new Rng(1), 0).map((c) => c.id).sort()).toEqual(['last_stand', 'recruiter', 'war_drums']);
    for (const id of book.owned) book.take(id);
    expect(dealCards(book, new Rng(1), 0.7).map((c) => c.kind)).toEqual(['boost', 'boost']);
  });
});
