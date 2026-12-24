import { describe, expect, it } from 'vitest';
import { getCar } from '../../src/sim/content/cars';
import { ALL_POWER_IDS, POWERS, type PowerId } from '../../src/sim/content/powers';
import { ALL_SUPPLIES, NO_SUPPLIES, SUPPLY, SUPPLY_PRICES, fitSupplies, hasSupply, powersFor, priceOfSupplies, supplyWords, withinBudget, withoutSupply, type Supplies } from '../../src/sim/content/supplies';
import { STAGES, stageMode, unlockedBefore } from '../../src/sim/modes/campaign';
import { Run, type RunOptions } from '../../src/sim/run/Run';
import { playRun } from '../../tools/balance/play';
import { emptyRun, play } from '../helpers/runHelpers';

const ALL: Supplies = { start_power: 'tesla_coil', order: 'plating', leave_out: ['saw_blades', 'ricochet', 'war_drums'], rerolls: true, soldiers: true, plates: true };
const supplied = (some: Partial<Supplies>, options: Partial<RunOptions> = {}): Run => emptyRun({ mode: { ...stageMode(6), beats: [], stream: null, meetings: [] }, ...options, supplies: { ...NO_SUPPLIES, ...some } });

/** Breaks a crate and returns the run at its draft. */
function draft(run: Run): Run {
  run.crates.spawn(0, 200, 1);
  play(run, 3000);
  expect(run.cards).toHaveLength(3);
  return run;
}
const ids = (run: Run): string[] => run.cards!.map(({ id }) => id);

describe('the basket', () => {
  it('costs what is in it, and more than two good runs pay with everything', () => {
    expect(priceOfSupplies(NO_SUPPLIES)).toBe(0);
    for (const id of ALL_SUPPLIES) {
      expect(hasSupply(ALL, id)).toBe(true);
      expect(priceOfSupplies(ALL) - priceOfSupplies(withoutSupply(ALL, id))).toBe(SUPPLY_PRICES[id]);
    }
    expect(priceOfSupplies(ALL)).toBeGreaterThan(2 * 290);
  });

  it('is filled again as far as the scrap goes', () => {
    expect(withinBudget(ALL, 5000)).toEqual(ALL);
    expect(withinBudget(ALL, 0)).toEqual(NO_SUPPLIES);
    for (let scrap = 0; scrap < 1000; scrap += 70) expect(priceOfSupplies(withinBudget(ALL, scrap))).toBeLessThanOrEqual(scrap);
  });

  it('drops what would do nothing', () => {
    expect(fitSupplies(ALL, ALL_POWER_IDS)).toEqual(ALL);
    expect(fitSupplies({ ...ALL, start_power: 'recruiter', leave_out: ['war_drums', 'plating', 'tesla_coil', 'saw_blades', 'saw_blades'] }, powersFor(ALL_POWER_IDS, false))).toMatchObject({
      start_power: null,
      order: 'plating',
      leave_out: ['tesla_coil', 'saw_blades'],
    });
  });

  it('has a name and a line for everything, in cells for a car without soldiers', () => {
    for (const id of ALL_SUPPLIES) expect(supplyWords(id, getCar('mule')).every((words) => words.length > 0)).toBe(true);
    expect(supplyWords('soldiers', getCar('nomad'))[1]).toContain('cells');
  });

  it('opens with stage 5, like endless', () => {
    expect(STAGES.find(({ unlocks }) => unlocks.some(({ kind }) => kind === 'store'))!.number).toBe(5);
    expect([unlockedBefore(5).store, unlockedBefore(6).store]).toEqual([false, true]);
  });
});

describe('a run with supplies', () => {
  it('is the same as ever without any', () => {
    const options = { mode: stageMode(6), bot: 'average', car: 'mule' } as const;
    expect(playRun(12, { ...options, supplies: NO_SUPPLIES })).toEqual(playRun(12, options));
  });

  it('is the same every time with the same ones', () => {
    const options = { mode: stageMode(6), bot: 'average', car: 'mule', supplies: ALL } as const;
    expect(playRun(12, options)).toEqual(playRun(12, options));
  });

  it('starts with the power, at the first level and in a slot', () => {
    const { powers } = supplied({ start_power: 'tesla_coil' });
    expect([powers.owned, powers.level('tesla_coil')]).toEqual([['tesla_coil'], 1]);
  });

  it('starts with more soldiers, or cells, up to the limit', () => {
    const { startSquad, squadCap } = stageMode(6);
    expect(supplied({ soldiers: true }).squad.count).toBe(startSquad + SUPPLY.soldiers);
    expect(supplied({ soldiers: true }, { car: 'nomad' }).squad.count).toBe(startSquad + SUPPLY.soldiers);
    expect(supplied({ soldiers: true }, { squad: squadCap - 2 }).squad.count).toBe(squadCap);
  });

  it('has a tougher car, on top of what the garage did', () => {
    const upgrades = { car: { weapon: 0, armor: 3, speed: 0, special: 0 }, shared: { start_squad: 0, squad_cap: 0, rerolls: 1, scrap_income: 0 } };
    const plain = supplied({}, { upgrades });
    const { car, rerollsLeft } = supplied({ plates: true, rerolls: true }, { upgrades });
    expect(car.maxHealth).toBe(Math.round(plain.car.maxHealth * (1 + SUPPLY.plates)));
    expect(car.health).toBe(car.maxHealth);
    expect(rerollsLeft).toBe(1 + SUPPLY.rerolls);
  });
});

describe('a supply order', () => {
  it('is in every draft and survives rerolls, until it is at its highest level', () => {
    for (let seed = 0; seed < 12; seed++) {
      const run = supplied({ order: 'plating', start_power: 'plating', rerolls: true }, { seed });
      for (const level of [2, 3]) {
        draft(run);
        if (level === 2) run.reroll();
        expect(new Set(ids(run)).size).toBe(3);
        const card = run.cards!.findIndex(({ id }) => id === 'plating');
        expect(run.cards!.filter((c) => c.kind === 'power' && c.ordered)).toEqual([{ kind: 'power', id: 'plating', fromLevel: level - 1, toLevel: level, ordered: true }]);
        run.choose(card);
        expect(run.powers.level('plating')).toBe(level);
      }
      expect(ids(draft(run))).not.toContain('plating');
    }
  });

  it('comes on top of an upgrade for something else', () => {
    let upgrades = 0;
    for (let seed = 0; seed < 60; seed++) {
      const run = draft(supplied({ order: 'plating', start_power: 'tesla_coil' }, { seed }));
      if (ids(run).includes('tesla_coil')) upgrades += 1;
      expect(ids(run)).toContain('plating');
    }
    expect(upgrades).toBeGreaterThan(30);
  });

  it('gives way when all slots are full', () => {
    const powers = new Map<PowerId, number>((['recruiter', 'field_medic', 'war_drums', 'tesla_coil', 'side_guns'] as const).map((id) => [id, 1]));
    const run = draft(supplied({ order: 'plating' }, { powers }));
    expect(run.powers.owned).toHaveLength(5);
    expect(run.cards!.every((card) => card.kind === 'power' && card.fromLevel === 1)).toBe(true);
  });

  it('of something this car or player cannot use does nothing', () => {
    const run = draft(supplied({ order: 'recruiter', start_power: 'war_drums' }, { car: 'nomad' }));
    expect(run.powers.owned).toEqual([]);
    expect(run.cards!.some((card) => card.kind === 'power' && (card.ordered || POWERS[card.id].needsSquad))).toBe(false);
    expect(supplied({ start_power: 'emp_pulse' }, { unlocked: unlockedBefore(6).powers }).powers.owned).toEqual([]);
  });
});

describe('powers left out', () => {
  it('never show up', () => {
    const leave_out: readonly PowerId[] = ['plating', 'tesla_coil', 'recruiter'];
    for (let seed = 0; seed < 40; seed++) {
      const run = draft(supplied({ leave_out, rerolls: true }, { seed, unlocked: unlockedBefore(6).powers }));
      run.reroll();
      expect(ids(run).some((id) => leave_out.includes(id as PowerId))).toBe(false);
    }
  });

  it('always leave enough for full slots and a real draft', () => {
    const few = unlockedBefore(1).powers.slice(0, SUPPLY.leastPool + 1);
    const { powers } = supplied({ leave_out: few.slice(0, 3) }, { unlocked: few });
    expect(powers.pool).toHaveLength(SUPPLY.leastPool);
    // The smallest choice anyone can have when the store is open.
    const alone = supplied({ leave_out: ['plating', 'tesla_coil', 'ricochet'] }, { car: 'nomad', unlocked: unlockedBefore(9).powers });
    expect(alone.powers.pool.length).toBeGreaterThanOrEqual(SUPPLY.leastPool);
    expect(alone.powers.pool).not.toContain('ricochet');
  });
});
