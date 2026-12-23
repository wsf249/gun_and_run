import { describe, expect, it } from 'vitest';
import { ALL_POWER_IDS, POWERS, POWER_TIERS, STARTER_POWERS, UNLOCKED_POWERS, type PowerId } from '../../../src/sim/content/powers';
import { Rng } from '../../../src/sim/rng';
import { dealCards } from '../../../src/sim/run/draft';
import { PowerBook, type PowerBookOptions } from '../../../src/sim/run/PowerBook';

const sprintBook = (options: Partial<PowerBookOptions> = {}): PowerBook =>
  new PowerBook({ slots: 3, firstLevel: 2, unlocked: ALL_POWER_IDS, hasSquad: true, ...options });
const seeds = Array.from({ length: 200 }, (_, i) => new Rng(i));

describe('power book', () => {
  it('starts powers at the first level, raises owned ones to 3 and respects the slots', () => {
    const book = sprintBook();
    for (const id of ['recruiter', 'tesla_coil', 'war_drums', 'mortar_crew'] as const) book.take(id);
    expect(book.owned).toEqual(['recruiter', 'tesla_coil', 'war_drums']);
    expect(book.level('recruiter')).toBe(2);
    book.take('recruiter');
    book.take('recruiter');
    expect(book.level('recruiter')).toBe(3);
    expect(book.tier('recruiter')).toBe(POWER_TIERS.recruiter[2]);
    expect(book.tier('mortar_crew')).toBeNull();
  });

  it('twelve powers to start with and eleven to unlock make up all 23', () => {
    expect([STARTER_POWERS.length, UNLOCKED_POWERS.length]).toEqual([12, 11]);
    expect([...STARTER_POWERS, ...UNLOCKED_POWERS].sort()).toEqual([...ALL_POWER_IDS].sort());
    expect(ALL_POWER_IDS.filter((id) => POWERS[id].needsSquad)).toHaveLength(7);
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
    const book = sprintBook();
    book.take('recruiter');
    for (const rng of seeds) {
      const cards = dealCards(book, rng, 0.7);
      expect(new Set(cards.map((c) => c.id)).size).toBe(3);
      expect(cards.every((c) => c.kind === 'power' && book.canTake(c.id) && c.toLevel > c.fromLevel)).toBe(true);
    }
  });

  it('usually include an upgrade once something is owned, and never two', () => {
    const book = sprintBook();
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
    const book = sprintBook();
    for (const id of ['recruiter', 'war_drums', 'last_stand'] as const) book.take(id);
    expect(dealCards(book, new Rng(1), 0).map((c) => c.id).sort()).toEqual(['last_stand', 'recruiter', 'war_drums']);
    for (const id of book.owned) book.take(id);
    expect(dealCards(book, new Rng(1), 0.7).map((c) => c.kind)).toEqual(['boost', 'boost', 'boost']);
  });

  it('only offer what is unlocked, and nothing for soldiers to a car without any', () => {
    const starters = sprintBook({ unlocked: STARTER_POWERS });
    const alone = sprintBook({ hasSquad: false });
    for (const rng of seeds) {
      expect(dealCards(starters, rng, 0.7).every((c) => STARTER_POWERS.includes(c.id as PowerId))).toBe(true);
      expect(dealCards(alone, rng, 0.7).some((c) => c.kind === 'power' && POWERS[c.id].needsSquad)).toBe(false);
    }
    expect(alone.pool).toHaveLength(16);
  });
});
