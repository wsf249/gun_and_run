import { describe, expect, it } from 'vitest';
import { FixedStep, SIM_STEP_MS } from '../../../src/sim/FixedStep';
import { BEHIND, ROAD_HALF_WIDTH } from '../../../src/sim/geometry';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { Run } from '../../../src/sim/run/Run';
import { ALL_BOTS } from '../../../tools/balance/bots';
import { playSprint } from '../../../tools/balance/play';
import { summarize } from '../../../tools/balance/report';

const newRun = (seed: number): Run => new Run({ mode: SPRINT, car: 'rustbucket', seed });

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
  const playInFrames = (seed: number, frames: readonly number[]): string[] => {
    const run = newRun(seed);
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

  it.each(ALL_BOTS)('%s: counts stay whole, nothing piles up, every run ends', (bot) => {
    for (let seed = 1; seed <= 25; seed++) {
      let steps = 0;
      const { result } = playSprint(bot, 10_000 + seed, (run) => {
        steps += 1;
        const { count } = run.squad;
        const bodies = [...run.gates.list, ...run.packs.list, ...run.crates.list, ...run.rammers.list];
        const ok =
          Number.isInteger(count) &&
          count >= 0 &&
          count <= run.squad.cap &&
          run.packs.list.every((p) => Number.isInteger(p.count) && p.count > 0 && p.count <= p.startCount) &&
          bodies.every((b) => finite(b.x, b.z) && b.z >= BEHIND && Math.abs(b.x) <= ROAD_HALF_WIDTH) &&
          bodies.length < 20 &&
          run.guns.bullets.length < 200 &&
          run.car.health >= 0 &&
          run.car.health <= run.car.maxHealth;
        if (!ok) throw new Error(`${bot} seed ${seed} step ${steps}: ${snapshot(run)}`);
      });
      expect(finite(result.score)).toBe(true);
    }
  });
});

describe('balance, small sample', () => {
  it('good play finishes and swings; careless play scores far less', () => {
    const [random, sensible] = [summarize('random', 40), summarize('sensible', 40)];
    expect(sensible.finished).toBeGreaterThan(0.85);
    expect(sensible.peak).toBeGreaterThan(30);
    expect(sensible.halved).toBeGreaterThan(0.5);
    expect(sensible.crates).toBeGreaterThan(1.5);
    expect(sensible.damage.car).toBeGreaterThan(0.35);
    expect(sensible.damage.car).toBeLessThan(0.65);
    expect(random.finished).toBeLessThan(sensible.finished);
  });
});
