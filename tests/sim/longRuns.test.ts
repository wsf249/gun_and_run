import { describe, expect, it } from 'vitest';
import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import { ALL_CAR_IDS, type CarId } from '../../src/sim/content/cars';
import { ALL_POWER_IDS } from '../../src/sim/content/powers';
import { BEHIND, ROAD_HALF_WIDTH } from '../../src/sim/geometry';
import { STAGES, stageMode } from '../../src/sim/modes/campaign';
import { ENDLESS } from '../../src/sim/modes/endless';
import { Rng } from '../../src/sim/rng';
import { Run } from '../../src/sim/run/Run';
import { playRun } from '../../tools/balance/play';

const finite = (...values: number[]): boolean => values.every(Number.isFinite);

/** Fails as soon as anything on the road is lost, stuck, not a number or too much. */
function watch(name: string): (run: Run) => void {
  let quietMs = 0;
  return (run) => {
    const { count } = run.squad;
    const lying = [...run.hazards.list, ...run.crates.list, ...run.bombs.list, ...run.effects.mines.list, ...run.effects.fires.list];
    const bodies = [...run.gates.list, ...run.packs.list, ...run.vehicles, ...lying];
    // Something has to be going on, bosses included, or the run has stalled.
    const quiet = bodies.length === 0 && run.bosses.fight === null;
    quietMs = quiet ? quietMs + SIM_STEP_MS : 0;
    const ok =
      Number.isInteger(count) &&
      count >= 0 &&
      count <= run.squad.cap &&
      run.packs.list.every((p) => Number.isInteger(p.count) && p.count > 0 && p.count <= 75) &&
      bodies.every((b) => finite(b.x, b.z) && b.z >= BEHIND && b.z < 1300 && Math.abs(b.x) <= ROAD_HALF_WIDTH + 20) &&
      run.bosses.list.every((part) => finite(part.x, part.z, part.health) && part.health > 0) &&
      run.enemyShots.list.every((shot) => finite(shot.x, shot.z)) &&
      bodies.length < 60 &&
      run.guns.bullets.length < 260 &&
      run.enemyShots.list.length < 60 &&
      run.warnings.list.length < 8 &&
      quietMs < 9000 &&
      finite(run.car.health) &&
      run.car.health <= run.car.maxHealth;
    if (!ok) {
      const { fight } = run.bosses;
      throw new Error(`${name} at ${run.timeMs}: squad ${count}, ${bodies.length} bodies, quiet ${quietMs}, boss ${fight?.id} ${fight?.act}\n${JSON.stringify(bodies.map((b) => [b.x, b.z]))}`);
    }
  };
}

describe('the campaign', () => {
  it.each(ALL_CAR_IDS)('every stage reaches an end in the %s', (car) => {
    for (const { number } of STAGES) {
      // Out of harm's way every other time, so that the bosses are met as well.
      const godMode = number % 2 === 0;
      const { result, bosses } = playRun(number, { car, bot: 'average', mode: stageMode(number), godMode, onStep: watch(`${car} ${number}`) });
      expect(result.stage).toBe(number);
      if (!godMode) continue;
      expect(result.won, `${car} ${number}`).toBe(true);
      expect(bosses).toHaveLength(stageMode(number).meetings.length);
    }
  });
});

describe('endless', () => {
  it.each(ALL_CAR_IDS)('ends by itself in the %s, with everything cleaned up on the way', (car) => {
    const { result } = playRun(11, { car, bot: 'average', mode: ENDLESS, onStep: watch(car) });
    expect(result).toMatchObject({ mode: 'endless', reason: 'wrecked', won: false });
    expect(result.score).toBe(result.distance);
  });

  it('survives ten minutes of god mode with five random powers', () => {
    const rng = new Rng(8);
    for (const car of ['rustbucket', 'mule'] satisfies CarId[]) {
      const powers = new Map(rng.shuffle(ALL_POWER_IDS).slice(0, 5).map((id) => [id, 3] as const));
      const check = watch(car);
      const run = new Run({ mode: ENDLESS, car, seed: 9, powers, godMode: true });
      for (let step = 0; run.timeMs < 600_000; step++) {
        if (run.cards !== null) run.choose(step % 3);
        run.step(SIM_STEP_MS, { targetX: Math.sin(step / 80) * 260 });
        run.drainEvents();
        check(run);
      }
      expect(run.result).toBeNull();
      expect(run.stats.bossesBeaten).toBeGreaterThan(2);
    }
  });
});

describe('determinism', () => {
  const trace = (stage: number, pick: number): string => {
    const run = new Run({ mode: stageMode(stage), car: 'longhorn', seed: 77, godMode: true });
    const states: unknown[] = [];
    for (let step = 0; run.result === null && step < 9000; step++) {
      if (run.cards !== null) run.choose(pick);
      run.step(SIM_STEP_MS, { targetX: Math.sin(step / 70) * 260 });
      run.drainEvents();
      if (step % 300 === 0) states.push([run.timeMs, run.squad.count, run.car.x, run.vehicles, run.hazards.list, run.bombs.list, run.bosses.list, run.stats]);
    }
    return JSON.stringify(states);
  };

  it('a stage with everything in it repeats exactly', () => {
    expect(trace(10, 1)).toBe(trace(10, 1));
    expect(trace(10, 1)).not.toBe(trace(10, 2));
  });
});
