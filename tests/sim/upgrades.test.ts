import { describe, expect, it } from 'vitest';
import { ALL_CAR_IDS, getCar } from '../../src/sim/content/cars';
import {
  CAR_TRACKS,
  NO_CAR_LEVELS,
  NO_SHARED_LEVELS,
  NO_UPGRADES,
  PER_LEVEL,
  SHARED_TRACKS,
  UPGRADE_LEVELS,
  carTrackWords,
  onlyScrapIncome,
  priceOf,
  sharedTrackWords,
  spentOn,
  upgradeCar,
  type RunUpgrades,
} from '../../src/sim/content/upgrades';
import { LAST_STAGE, stageMode } from '../../src/sim/modes/campaign';
import { TYPICAL_SCRAP, typicalPlayer } from '../../src/sim/modes/typical';
import { Run } from '../../src/sim/run/Run';
import { emptyRun, play } from '../helpers/runHelpers';

const LEVELS = [0, 1, 2, 3, 4, 5];
const FULL: RunUpgrades = {
  car: { weapon: 5, armor: 5, speed: 5, special: 5 },
  shared: { start_squad: 5, squad_cap: 5, rerolls: 5, scrap_income: 5 },
};

describe('upgrade prices', () => {
  it.each([...CAR_TRACKS, ...SHARED_TRACKS])('%s gets dearer five times and then stops', (track) => {
    const prices = LEVELS.map((level) => priceOf(track, level));
    expect(prices[UPGRADE_LEVELS]).toBeNull();
    const real = prices.slice(0, UPGRADE_LEVELS) as number[];
    expect(real).toEqual([...real].sort((a, b) => a - b));
    expect(spentOn(track, UPGRADE_LEVELS)).toBe(real.reduce((a, b) => a + b, 0));
  });

  it('give a player who only plays on about 4.5% weapon and armor a stage, and the first level after one run', () => {
    expect(priceOf('weapon', 0)!).toBeLessThan(TYPICAL_SCRAP[1]);
    for (let stage = 3; stage <= LAST_STAGE; stage++) {
      const { car } = typicalPlayer(stage).upgrades;
      const have = PER_LEVEL.weapon * ((car.weapon + car.armor) / 2);
      expect(Math.abs(have - 0.045 * (stage - 1)), `stage ${stage}`).toBeLessThan(0.1);
    }
  });
});

describe('upgrades in a run', () => {
  it('change nothing without levels', () => {
    for (const id of ALL_CAR_IDS) expect(upgradeCar(getCar(id), NO_CAR_LEVELS)).toEqual(getCar(id));
  });

  it('raise the car, the squad and the scrap by what they say', () => {
    const options = { mode: stageMode(1), car: 'mule', seed: 1 } as const;
    const plain = new Run({ ...options, upgrades: NO_UPGRADES });
    const better = new Run({ ...options, upgrades: FULL });
    expect(better.car.maxHealth).toBe(Math.round(plain.car.maxHealth * (1 + 5 * PER_LEVEL.armor)));
    expect(better.car.definition.steerSpeed).toBeCloseTo(plain.car.definition.steerSpeed * 1.3);
    expect(better.car.definition.gun.damage).toBeCloseTo(plain.car.definition.gun.damage * (1 + 5 * PER_LEVEL.weapon));
    expect([better.squad.count - plain.squad.count, better.squad.cap - plain.squad.cap]).toEqual([5, 10]);
    const lateTo = { startMs: 60_000, godMode: true };
    expect(emptyRun({ ...lateTo, upgrades: FULL }).scrap).toBeCloseTo(emptyRun(lateTo).scrap * 1.4, 0);
  });

  it.each(ALL_CAR_IDS)('every level of the special rule makes the %s better and says so', (id) => {
    const car = getCar(id);
    const words = LEVELS.map((level) => carTrackWords('special', car, level));
    expect(new Set(words).size).toBe(LEVELS.length);
    const cars = LEVELS.map((special) => JSON.stringify(upgradeCar(car, { ...NO_CAR_LEVELS, special })));
    expect(new Set(cars).size).toBe(LEVELS.length);
  });

  it('say something different on every level', () => {
    for (const track of SHARED_TRACKS) expect(new Set(LEVELS.map((level) => sharedTrackWords(track, level))).size, track).toBe(LEVELS.length);
  });

  it('leave only the scrap where best scores are kept', () => {
    expect(onlyScrapIncome(FULL)).toEqual({ car: NO_CAR_LEVELS, shared: { ...NO_SHARED_LEVELS, scrap_income: 5 } });
  });
});

describe('rerolls', () => {
  const drafting = (rerolls: number, extra = {}): Run => {
    const run = emptyRun({ upgrades: { ...NO_UPGRADES, shared: { ...NO_SHARED_LEVELS, rerolls } }, ...extra });
    run.crates.spawn(0, 200, 1);
    play(run, 3000);
    expect(run.cards).toHaveLength(3);
    return run;
  };

  it('swap all three cards for others, as often as was bought', () => {
    const run = drafting(2);
    for (const left of [1, 0]) {
      const before = run.cards!.map((card) => card.id);
      run.reroll();
      expect(run.rerollsLeft).toBe(left);
      expect(run.cards!.map((card) => card.id).filter((id) => before.includes(id))).toEqual([]);
    }
    const last = run.cards;
    expect(run.canReroll).toBe(false);
    run.reroll();
    expect(run.cards).toBe(last);
  });

  it('are not wasted when there is nothing else to offer', () => {
    const run = drafting(2, { unlocked: ['plating', 'saw_blades', 'ricochet'] });
    expect(run.canReroll).toBe(false);
    run.reroll();
    expect(run.rerollsLeft).toBe(2);
  });
});

describe('how far a run got', () => {
  it('grows along the road and is 1 only when won', () => {
    const lostAt = (startMs: number): number => {
      const run = new Run({ mode: stageMode(1), car: 'rustbucket', seed: 3, startMs });
      run.car.damage(1e9);
      play(run, 50);
      return run.result!.reached;
    };
    expect(lostAt(0)).toBeLessThan(0.05);
    expect(lostAt(40_000)).toBeCloseTo(0.4, 1);
    expect(lostAt(79_000)).toBeLessThan(0.81);
  });
});
