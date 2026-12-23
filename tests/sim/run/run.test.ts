import { describe, expect, it } from 'vitest';
import { FixedStep, SIM_STEP_MS } from '../../../src/sim/FixedStep';
import { BEHIND, ROAD_HALF_WIDTH } from '../../../src/sim/geometry';
import { ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { ALL_POWER_IDS } from '../../../src/sim/content/powers';
import { PRACTICE } from '../../../src/sim/modes/practice';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { Rng } from '../../../src/sim/rng';
import { Run, type RunOptions } from '../../../src/sim/run/Run';
import { ALL_BOTS } from '../../../tools/balance/bots';
import { playRun } from '../../../tools/balance/play';
import { summarize } from '../../../tools/balance/report';

const newRun = (seed: number, options: Partial<RunOptions> = {}): Run =>
  new Run({ mode: SPRINT, car: 'rustbucket', seed, ...options });

/** Everything a view or score could read, as plain data. */
const snapshot = (run: Run): string =>
  JSON.stringify([
    run.timeMs,
    run.squad.count,
    run.squad.peak,
    run.car.x,
    run.car.health,
    run.gates.list,
    run.packs.list,
    run.crates.list,
    run.rammers.list,
    run.barricades.list,
    run.guns.bullets,
    run.score,
    run.result,
  ]);

describe('determinism', () => {
  /** Steers by step number, so only the way steps are grouped into frames differs. */
  const playInFrames = (seed: number, frames: readonly number[], options: Partial<RunOptions> = {}): string[] => {
    const run = newRun(seed, options);
    const stepper = new FixedStep(SIM_STEP_MS, 100);
    const states: string[] = [];
    let steps = 0;
    for (let frame = 0; run.result === null; frame++) {
      stepper.advance(frames[frame % frames.length]!, (dt) => {
        if (run.result !== null) return;
        if (run.cards !== null) run.choose(steps % 3);
        run.step(dt, { targetX: Math.sin(steps / 70) * 260 });
        steps += 1;
        if (steps % 300 === 0) states.push(snapshot(run));
      });
    }
    return [...states, snapshot(run)];
  };

  it('same seed and inputs give the same run at any frame rate', () => {
    for (const seed of [1, 2, 3]) {
      const smooth = playInFrames(seed, [SIM_STEP_MS]);
      expect(playInFrames(seed, [50])).toEqual(smooth);
      expect(playInFrames(seed, [6.94, 33.4, 16.6, 90, 1])).toEqual(smooth);
    }
  });

  it.each(ALL_CAR_IDS)('%s with powers that roll dice repeats exactly too', (car) => {
    const options = { car, slots: 5, powers: new Map([['volatile_cargo', 3], ['oil_fire', 3], ['drone_wingman', 3]] as const) };
    expect(playInFrames(5, [33.4, 7, 50], options)).toEqual(playInFrames(5, [SIM_STEP_MS], options));
  });

  it('different seeds give different runs', () => {
    expect(playInFrames(1, [16])).not.toEqual(playInFrames(2, [16]));
  });

  it('the card picked does not change what the road brings', () => {
    const roads = [0, 1, 2].map((card) => {
      const run = newRun(9);
      const kinds: string[] = [];
      let lastId = 0;
      while (run.timeMs < 50_000 && run.result === null) {
        if (run.cards !== null) run.choose(card);
        run.step(SIM_STEP_MS, { targetX: run.crates.list[0]?.x ?? 0 });
        const newest = run.gates.list.at(-1);
        if (newest !== undefined && newest.id !== lastId) {
          lastId = newest.id;
          kinds.push(newest.left.base.op + newest.right.base.op);
        }
      }
      return kinds.slice(0, 5);
    });
    expect(roads[1]).toEqual(roads[0]);
    expect(roads[2]).toEqual(roads[0]);
  });
});

describe('soak', () => {
  const finite = (...values: number[]): boolean => values.every(Number.isFinite);

  const watch = (name: string) => (run: Run): void => {
    const { count } = run.squad;
    const groups = [run.packs.list, run.crates.list, run.rammers.list, run.effects.mines.list, run.effects.fires.list];
    const bodies = [...run.gates.list, ...groups.flat()];
    const ok =
      Number.isInteger(count) &&
      count >= 0 &&
      count <= run.squad.cap &&
      run.packs.list.every((p) => Number.isInteger(p.count) && p.count > 0 && p.count <= p.startCount) &&
      bodies.every((b) => finite(b.x, b.z) && b.z >= BEHIND && Math.abs(b.x) <= ROAD_HALF_WIDTH + 20) &&
      bodies.length < 45 &&
      run.guns.bullets.length < 200 &&
      run.car.health >= 0 &&
      run.car.health <= run.car.maxHealth;
    if (!ok) throw new Error(`${name} at ${run.timeMs}: ${snapshot(run)}`);
  };

  it.each(ALL_BOTS)('%s: counts stay whole, nothing piles up, every run ends', (bot) => {
    for (let seed = 1; seed <= 20; seed++) {
      const { result } = playRun(10_000 + seed, { bot, onStep: watch(bot) });
      expect(finite(result.score)).toBe(true);
    }
  });

  it.each(ALL_CAR_IDS)('%s survives a sprint and five minutes with the same rules', (car) => {
    for (let seed = 1; seed <= 8; seed++) playRun(20_000 + seed, { car, onStep: watch(car) });
    for (let seed = 1; seed <= 2; seed++) playRun(seed, { car, mode: PRACTICE, onStep: watch(car) });
  });

  it('five random level 3 powers at once never break a run', () => {
    const rng = new Rng(4);
    for (let i = 0; i < 24; i++) {
      const powers = new Map(rng.shuffle(ALL_POWER_IDS).slice(0, 5).map((id) => [id, 3] as const));
      const car = ALL_CAR_IDS[i % ALL_CAR_IDS.length]!;
      playRun(300 + i, { car, slots: 5, powers, onStep: watch([car, ...powers.keys()].join()) });
    }
  });
});

describe('balance, small sample', () => {
  it('good play finishes and swings; careless play scores far less', () => {
    const [random, sensible] = [summarize(30, { bot: 'random' }), summarize(30)];
    expect(sensible.finished).toBeGreaterThan(0.85);
    expect(sensible.peak).toBeGreaterThan(30);
    expect(sensible.halved).toBeGreaterThan(0.5);
    expect(sensible.crates).toBeGreaterThan(1.5);
    expect(sensible.damage.car).toBeGreaterThan(0.35);
    expect(sensible.damage.car).toBeLessThan(0.65);
    expect(random.finished).toBeLessThan(sensible.finished);
  });

  it('every car reaches the end and scores within a fifth of the average', () => {
    const cars = ALL_CAR_IDS.map((car) => ({ car, ...summarize(25, { car }) }));
    const average = cars.reduce((sum, s) => sum + s.score, 0) / cars.length;
    for (const { car, score, finished } of cars) {
      expect(finished, car).toBeGreaterThan(0.85);
      expect(Math.abs(score / average - 1), car).toBeLessThan(0.2);
    }
  }, 30_000);
});
