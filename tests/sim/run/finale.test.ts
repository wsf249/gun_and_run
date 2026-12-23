import { describe, expect, it } from 'vitest';
import { SIM_STEP_MS } from '../../../src/sim/FixedStep';
import { ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { ROAD_HALF_WIDTH } from '../../../src/sim/geometry';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { computeScore } from '../../../src/sim/run/score';
import { emptyRun, eventsOf, play } from '../../helpers/runHelpers';

const charge = (squad: number) => {
  const run = emptyRun({ squad, startMs: 60_000 });
  const events = play(run, 30_000);
  return { run, events };
};

describe('the charge', () => {
  it('takes each line’s number off the squad', () => {
    const { run, events } = charge(40);
    const broken = eventsOf(events, 'barricadeBroken');
    const lost = eventsOf(events, 'soldiersLost').map((e) => e.count);
    expect(lost.slice(0, 4)).toEqual(broken.slice(0, 4).map((e) => e.cost));
    expect(run.squad.count).toBe(0);
    expect(run.result).toMatchObject({ reason: 'finished', linesBroken: broken.length });
  });

  it('gets further with more soldiers, and scores more', () => {
    const results = [0, 10, 25, 40, 60].map((n) => charge(n).run.result!);
    const lines = results.map((r) => r.linesBroken);
    const scores = results.map((r) => r.score);
    expect(lines).toEqual([...lines].sort((a, b) => a - b));
    expect(scores).toEqual([...new Set(scores)].sort((a, b) => a - b));
    expect(lines[4]!).toBeGreaterThan(lines[1]! + 3);
  });

  it('lets a car with no soldiers ram a line or two and still ends properly', () => {
    const { run } = charge(0);
    expect(run.result!.reason).toBe('finished');
    expect(run.result!.linesBroken).toBeGreaterThanOrEqual(1);
    expect(run.result!.linesBroken).toBeLessThanOrEqual(4);
  });

  it('shooting weakens a line only down to its fixed share', () => {
    const run = emptyRun({ squad: 60, startMs: 60_000 });
    play(run, 10);
    const line = () => run.barricades.list[3]!;
    const { startCost } = line();
    run.barricades.damage(line(), 1e9, 'car');
    expect(run.barricades.costOf(line(), line().weakX + 200)).toBe(Math.ceil(startCost * SPRINT.finale.unshootableShare));
    expect(run.barricades.stopsBullets(line())).toBe(false);
  });

  it('costs half where a line is cracked, and only there', () => {
    const run = emptyRun({ squad: 60, startMs: 60_000 });
    play(run, 10);
    const { weakSpot } = SPRINT.finale;
    for (const line of run.barricades.list) {
      const edge = line.weakX + weakSpot.halfWidth;
      expect(run.barricades.costOf(line, line.weakX)).toBe(Math.ceil(line.startCost * weakSpot.share));
      expect(run.barricades.costOf(line, edge)).toBe(Math.ceil(line.startCost * weakSpot.share));
      expect(run.barricades.costOf(line, edge + 1)).toBe(line.startCost);
    }
  });

  it.each(ALL_CAR_IDS)('puts every crack within reach of the %s, and never straight behind the last', (car) => {
    const { weakSpot, spacing, chargeSpeed } = SPRINT.finale;
    for (let seed = 1; seed <= 40; seed++) {
      const run = emptyRun({ squad: 60, startMs: 60_000, seed, car });
      play(run, 10);
      const spots = run.barricades.list.map((line) => line.weakX);
      const reach = ROAD_HALF_WIDTH - run.car.halfWidth;
      spots.slice(1).forEach((x, i) => {
        const move = Math.abs(x - spots[i]!);
        expect(move).toBeGreaterThanOrEqual(weakSpot.step[0] * 0.9);
        expect(move - weakSpot.halfWidth).toBeLessThan(run.car.definition.steerSpeed * (spacing / chargeSpeed) * 0.6);
        expect(Math.abs(x)).toBeLessThan(reach);
      });
    }
  });

  it('rewards steering with more lines, and leaves the rest of the run as it was', () => {
    const lines = (aims: boolean): number => {
      let sum = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const run = emptyRun({ squad: 45, startMs: 60_000, seed });
        while (run.result === null) run.step(SIM_STEP_MS, { targetX: aims ? (run.barricades.list[0]?.weakX ?? 0) : 330 });
        sum += run.result.linesBroken;
      }
      return sum / 20;
    };
    expect(lines(true)).toBeGreaterThan(lines(false) + 1.5);
  });

  it('ends after the last line when nothing can stop the car', () => {
    const run = emptyRun({ squad: 60, startMs: 60_000, godMode: true });
    play(run, 60_000);
    expect(run.result!.linesBroken).toBe(SPRINT.finale.lines);
    expect(run.barricades.list).toHaveLength(0);
  });

  it('time in the charge adds nothing to the score', () => {
    const parts = { timeMs: 60_000, kills: 0, vehiclesDestroyed: 0, cratesBroken: 0, lines: 2.5 };
    expect(computeScore(SPRINT.score, parts)).toBe(600 + 750);
  });
});
