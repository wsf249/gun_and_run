import { describe, expect, it } from 'vitest';
import { GATE } from '../../../src/sim/content/combat';
import { gateSideAt } from '../../../src/sim/run/Gates';
import { applyGate, gateLabel } from '../../../src/sim/run/gateMath';
import { addPanel, emptyRun, eventsOf, play, withPower } from '../../helpers/runHelpers';

const times2 = () => addPanel(0, { base: { op: 'times', factor: 2 }, cap: 0 });
const divide2 = () => addPanel(0, { base: { op: 'divide', by: 2 }, cap: 0 });

describe('gate math', () => {
  it.each([
    [{ op: 'add', amount: 7 }, 10, 17],
    [{ op: 'add', amount: -7 }, 10, 3],
    [{ op: 'add', amount: -20 }, 10, 0],
    [{ op: 'times', factor: 2 }, 23, 46],
    [{ op: 'times', factor: 2 }, 0, 0],
    [{ op: 'divide', by: 2 }, 11, 6],
    [{ op: 'divide', by: 2 }, 1, 1],
    [{ op: 'divide', by: 2 }, 0, 0],
  ] as const)('%o on a squad of %i leaves %i', (value, squad, expected) => {
    expect(applyGate(value, squad)).toBe(expected);
  });

  it('labels every kind', () => {
    expect(
      [
        gateLabel({ op: 'add', amount: 4 }),
        gateLabel({ op: 'add', amount: -4 }),
        gateLabel({ op: 'times', factor: 2 }),
        gateLabel({ op: 'divide', by: 2 }),
      ],
    ).toEqual(['+4', '-4', 'x2', '÷2']);
  });
});

describe('passing gates', () => {
  it('the middle of the car decides, with no gap between the halves', () => {
    const sides = (line: number) => [-300, -0.001, 0, 0.001, 300].map((x) => gateSideAt(x, { x: line }));
    expect(sides(0)).toEqual(['left', 'left', 'right', 'right', 'right']);
    expect(sides(150)).toEqual(['left', 'left', 'left', 'left', 'right']);
  });

  it('sliding gates move their line, always span the road, and count the side you are on when they pass', () => {
    const run = emptyRun();
    run.gates.spawn(800, addPanel(5), addPanel(-3), 0);
    const [pair] = run.gates.list;
    const seen: number[] = [];
    while (pair!.taken === null) {
      play(run, 1);
      seen.push(pair!.x);
    }
    expect(Math.max(...seen)).toBeGreaterThan(140);
    expect(Math.min(...seen)).toBeLessThan(-100);
    expect(Math.max(...seen.map(Math.abs))).toBeLessThanOrEqual(GATE.slideReach);
    expect(pair!.taken).toBe(run.car.x < pair!.x ? 'left' : 'right');
  });

  it('applies exactly the number shown, once, on the side the car is on', () => {
    for (const x of [-120, 120]) {
      const run = emptyRun();
      run.gates.spawn(20, addPanel(5), addPanel(-3));
      const shown = run.gates.valueOf(x < 0 ? run.gates.list[0]!.left : run.gates.list[0]!.right);
      const events = play(run, 2000, x);
      expect(eventsOf(events, 'gatePassed')).toHaveLength(1);
      expect(run.squad.count).toBe(applyGate(shown, 10));
      expect(run.squad.count).toBe(x < 0 ? 18 : 7);
      expect(run.gates.list).toHaveLength(0);
    }
  });

  it('Rustbucket adds 3 to add gates only', () => {
    const run = emptyRun();
    expect(run.gates.valueOf(addPanel(5))).toEqual({ op: 'add', amount: 8 });
    expect(run.gates.valueOf(addPanel(0))).toEqual({ op: 'add', amount: 0 });
    expect(run.gates.valueOf(addPanel(-5))).toEqual({ op: 'add', amount: -5 });
    expect(run.gates.valueOf(times2())).toEqual({ op: 'times', factor: 2 });
  });

  it('turns soldiers past the cap into overdrive', () => {
    const run = emptyRun({ squad: 40 });
    run.gates.spawn(5, times2(), divide2());
    const events = play(run, 100, -100);
    expect(run.squad.count).toBe(60);
    expect(eventsOf(events, 'gatePassed')[0]).toMatchObject({ before: 40, after: 60, overflow: 20 });
    expect(run.squad.overdriveMs).toBeGreaterThan(2000);
    expect(run.squad.fireRate).toBeGreaterThan(1);
    play(run, 3000);
    expect(run.squad.fireRate).toBe(1);
  });
});

describe('charging gates', () => {
  it('shots raise only the half they hit, stop at the cap and then pass through', () => {
    const run = emptyRun();
    run.gates.spawn(900, addPanel(3, { cap: 5 }), addPanel(3, { cap: 5 }));
    play(run, 2600, -150);
    const [pair] = run.gates.list;
    expect(pair!.left.base).toEqual({ op: 'add', amount: 5 });
    expect(pair!.right.base).toEqual({ op: 'add', amount: 3 });
    expect(run.gates.stopsBullets(pair!.left)).toBe(false);
    expect(run.gates.chargeOf(pair!.left)).toBe(1);
  });

  it('a red gate can climb to green', () => {
    const run = emptyRun({ squad: 40 });
    run.gates.spawn(900, addPanel(-4, { cap: 4 }), addPanel(1));
    const charged = eventsOf(play(run, 3200, -150), 'gateCharged');
    expect(charged.filter((e) => e.turnedGood)).toHaveLength(1);
    expect(charged.at(-1)).toMatchObject({ full: true, value: { op: 'add', amount: 7 } });
  });

  it('multiply and divide gates ignore shots', () => {
    const run = emptyRun();
    run.gates.spawn(900, times2(), divide2());
    expect(eventsOf(play(run, 2500, -150), 'gateCharged')).toHaveLength(0);
  });

  it('a level 3 jammer raises the cap and turns x2 into x3', () => {
    const run = withPower('gate_jammer', 3, { squad: 50 });
    run.gates.spawn(900, times2(), addPanel(3, { cap: 5 }));
    play(run, 3000, -150);
    expect(run.gates.list[0]!.left.base).toEqual({ op: 'times', factor: 3 });
    const other = withPower('gate_jammer', 3, { squad: 50 });
    other.gates.spawn(900, times2(), addPanel(3, { cap: 5 }));
    play(other, 3000, 150);
    expect(other.gates.valueOf(other.gates.list[0]!.right)).toEqual({ op: 'add', amount: 17 });
  });

  it('a level 3 medic halves red gates, rounding against the player', () => {
    const run = withPower('field_medic', 3);
    expect(run.gates.valueOf(addPanel(-5))).toEqual({ op: 'add', amount: -3 });
  });
});
