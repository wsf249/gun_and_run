import { describe, expect, it } from 'vitest';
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
    expect(run.barricades.costOf(line())).toBe(Math.ceil(startCost * SPRINT.finale.unshootableShare));
    expect(run.barricades.stopsBullets(line())).toBe(false);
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
