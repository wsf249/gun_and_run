import { describe, expect, it } from 'vitest';
import { GATE } from '../../../src/sim/content/combat';
import { gateSideAt, pointCost, type GatePanel } from '../../../src/sim/run/Gates';
import { applyGate, gateLabel } from '../../../src/sim/run/gateMath';
import { addPanel, emptyRun, eventsOf, play, withPower } from '../../helpers/runHelpers';

const times = (factor: number) => addPanel(0, { base: { op: 'times', factor } });
const times2 = () => times(2);
const amountOf = ({ base }: GatePanel): number => (base.op === 'add' ? base.amount : NaN);
const divide2 = () => addPanel(0, { base: { op: 'divide', by: 2 } });

describe('gate math', () => {
  it.each([
    [{ op: 'add', amount: 7 }, 10, 17],
    [{ op: 'add', amount: -7 }, 10, 3],
    [{ op: 'add', amount: -20 }, 10, 0],
    [{ op: 'times', factor: 2 }, 23, 46],
    [{ op: 'times', factor: 2 }, 0, 0],
    [{ op: 'times', factor: 1.5 }, 10, 15],
    [{ op: 'times', factor: 1.5 }, 11, 17],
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
        gateLabel({ op: 'times', factor: 1.5 }),
        gateLabel({ op: 'divide', by: 2 }),
      ],
    ).toEqual(['+4', '-4', 'x2', 'x1.5', '÷2']);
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
  it('shots raise only the half they hit, for as long as they hit it', () => {
    const run = emptyRun();
    run.gates.spawn(900, addPanel(3), addPanel(3));
    const [pair] = run.gates.list;
    const said: number[] = [];
    for (let i = 0; i < 3; i++) {
      play(run, 1000, -150);
      said.push(amountOf(pair!.left));
      expect(run.gates.stopsBullets(pair!.left)).toBe(true);
    }
    expect(said[0]).toBeGreaterThan(3);
    expect(said[2]).toBeGreaterThan(said[1]!);
    expect(amountOf(pair!.right)).toBe(3);
  });

  it('each point above the start costs more than the last; a red gate climbs evenly up to zero', () => {
    const green = [5, 6, 7, 8].map((amount) => pointCost({ start: 5, costPerPoint: 40 }, amount));
    expect(green[0]).toBe(40);
    for (let i = 1; i < green.length; i++) expect(green[i]).toBeGreaterThan(green[i - 1]!);
    const red = [-6, -3, -1, 0, 1, 2].map((amount) => pointCost({ start: -6, costPerPoint: 40 }, amount));
    expect(red.slice(0, 4)).toEqual([40, 40, 40, 40]);
    expect(red[4]).toBeGreaterThan(40);
    expect(red[5]).toBeGreaterThan(red[4]!);
  });

  it('twenty times the fire is far from twenty times the points', () => {
    const raised = (damage: number): number => {
      const run = emptyRun();
      run.gates.spawn(900, addPanel(0), addPanel(0));
      run.gates.charge(run.gates.list[0]!, 'left', damage, 'car', -150);
      return amountOf(run.gates.list[0]!.left);
    };
    expect(raised(300)).toBeGreaterThanOrEqual(4);
    expect(raised(6000)).toBeLessThan(raised(300) * 7);
  });

  it('a red gate can climb to green', () => {
    const run = emptyRun({ squad: 40 });
    run.gates.spawn(900, addPanel(-4), addPanel(1));
    const charged = eventsOf(play(run, 3200, -150), 'gateCharged');
    expect(charged.filter((e) => e.turnedGood)).toHaveLength(1);
    expect(amountOf(run.gates.list[0]!.left)).toBeGreaterThan(0);
  });

  it('multiply and divide gates ignore shots', () => {
    const run = emptyRun();
    run.gates.spawn(900, times2(), divide2());
    expect(eventsOf(play(run, 2500, -150), 'gateCharged')).toHaveLength(0);
  });

  it('a jammer makes shots count for more, and at level 3 makes better multipliers', () => {
    const raisedBy = (level: number | null): number => {
      const run = level === null ? emptyRun() : withPower('gate_jammer', level);
      run.gates.spawn(900, addPanel(3), addPanel(3));
      play(run, 3000, -150);
      return amountOf(run.gates.list[0]!.left) - 3;
    };
    const raised = [null, 1, 2, 3].map(raisedBy);
    for (let i = 1; i < raised.length; i++) expect(raised[i]).toBeGreaterThan(raised[i - 1]!);
    const run = withPower('gate_jammer', 3, { squad: 50 });
    run.gates.spawn(900, times(2), times(1.5));
    play(run, 3000, -150);
    const { left, right } = run.gates.list[0]!;
    expect(left.base).toEqual({ op: 'times', factor: 3 });
    expect([left, right].map((panel) => run.gates.stopsBullets(panel))).toEqual([false, true]);
  });

  it('a level 3 medic halves red gates, rounding against the player', () => {
    const run = withPower('field_medic', 3);
    expect(run.gates.valueOf(addPanel(-5))).toEqual({ op: 'add', amount: -3 });
  });
});
