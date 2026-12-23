import { describe, expect, it } from 'vitest';
import { RAMMER } from '../../../src/sim/content/combat';
import { ALL_CAR_IDS, getCar } from '../../../src/sim/content/cars';
import { ROAD_HALF_WIDTH } from '../../../src/sim/geometry';
import { addPanel, emptyRun, eventsOf, play } from '../../helpers/runHelpers';
import { TestTargets } from '../../helpers/TestTargets';

describe('every car', () => {
  it.each(ALL_CAR_IDS)('%s drives, stays on the road and hits what is ahead', (car) => {
    const run = emptyRun({ car, squad: 0 });
    const target = new TestTargets(run).put('vehicle', ROAD_HALF_WIDTH - 60, 300);
    play(run, 2000, 9999);
    expect(run.car.x).toBe(ROAD_HALF_WIDTH - getCar(car).halfWidth);
    expect(target.health).toBeLessThan(target.maxHealth);
  });
});

describe('Skitter', () => {
  const atRange = (z: number): number => {
    const run = emptyRun({ car: 'skitter', squad: 0 });
    new TestTargets(run).put('vehicle', 0, z);
    play(run, 3000);
    return run.stats.damage.car ?? 0;
  };

  it('does far more up close', () => {
    expect(atRange(120)).toBeGreaterThan(atRange(500) * 2.5);
    expect(atRange(800)).toBe(0);
  });

  it('close calls build damage up to a limit, and a blow takes them all', () => {
    const run = emptyRun({ car: 'skitter', squad: 0 });
    const calls = [];
    for (let i = 0; i < 7; i++) {
      run.crates.spawn(140, 200, 1e6);
      calls.push(...eventsOf(play(run, 1500), 'closeCall').map((e) => e.level));
    }
    expect(calls).toEqual([1, 2, 3, 4, 5]);
    expect(run.rule.level).toBe(1);
    expect(run.rule.damage).toBeCloseTo(1.6);
    run.crates.spawn(0, 150, 1e6);
    const events = play(run, 1500);
    expect(eventsOf(events, 'closeCallsLost')).toEqual([{ type: 'closeCallsLost', level: 5 }]);
    expect(run.rule.damage).toBe(1);
  });

  it('passing at a safe distance is no close call', () => {
    const run = emptyRun({ car: 'skitter', squad: 0 });
    run.crates.spawn(-250, 200, 1e6);
    expect(eventsOf(play(run, 1500, 150), 'closeCall')).toHaveLength(0);
  });
});

describe('Mule', () => {
  it('holds 80 where the others hold 60', () => {
    const caps = ALL_CAR_IDS.map((car) => {
      const run = emptyRun({ car, squad: 50 });
      run.gates.spawn(5, addPanel(70), addPanel(70));
      play(run, 100);
      return run.squad.count;
    });
    expect(caps).toEqual([60, 60, 80, 60, 60]);
  });

  it('runs over a small pack for free but has to fight a bigger one', () => {
    const lost = (raiders: number): number => {
      const run = emptyRun({ car: 'mule', squad: 40 });
      run.packs.spawn(0, 170, raiders);
      play(run, 1500);
      expect(run.stats.kills).toBe(raiders);
      return 40 - run.squad.count;
    };
    const { crushes } = getCar('mule');
    expect([lost(crushes), lost(40) > 5]).toEqual([0, true]);
  });

  it('rockets hurt neighbours of what they hit', () => {
    const run = emptyRun({ car: 'mule', squad: 0 });
    const targets = new TestTargets(run);
    targets.put('vehicle', 0, 400);
    const neighbour = targets.put('vehicle', 120, 400);
    play(run, 1500);
    expect(neighbour.health).toBeLessThan(neighbour.maxHealth);
  });

  it('takes longer to cross the road than any other', () => {
    const speeds = ALL_CAR_IDS.map((id) => getCar(id).steerSpeed);
    expect(getCar('mule').steerSpeed).toBe(Math.min(...speeds));
  });
});

describe('Longhorn', () => {
  it('spins up in place, forgives a drifting thumb and drops when it changes lane', () => {
    const run = emptyRun({ car: 'longhorn', squad: 0 });
    play(run, 3000);
    expect([run.rule.level, run.rule.fireRate]).toEqual([1, 1]);
    for (let t = 0; t < 3000; t += 100) play(run, 100, Math.sin(t / 300) * 45);
    expect(run.rule.level).toBe(1);
    play(run, 250, 280);
    expect(run.rule.level).toBeLessThan(0.7);
    play(run, 3000, 280);
    expect(run.rule.level).toBe(1);
  });
});

describe('Nomad', () => {
  it('goes through everything in its lane, once each', () => {
    const run = emptyRun({ car: 'nomad', squad: 0 });
    const targets = new TestTargets(run);
    const row = [300, 500, 700].map((z) => targets.put('vehicle', 0, z));
    play(run, 420);
    const { damage } = getCar('nomad').gun;
    expect(row.map((t) => Math.round(t.maxHealth - t.health))).toEqual([damage, damage, damage]);
  });

  it('gates load its gun with whole cells, multiply and divide included', () => {
    const run = emptyRun({ car: 'nomad', squad: 10 });
    const plain = run.rule.damage;
    run.gates.spawn(5, addPanel(0, { base: { op: 'times', factor: 2 }, cap: 0 }), addPanel(1));
    play(run, 100, -100);
    expect(run.squad.count).toBe(20);
    expect(run.rule.damage).toBeGreaterThan(plain);
    run.gates.spawn(5, addPanel(0, { base: { op: 'divide', by: 2 }, cap: 0 }), addPanel(1));
    play(run, 100, -100);
    expect(run.squad.count).toBe(10);
  });

  it('has nobody to fire, fall or fight: raiders reach the car and knock out some cells', () => {
    const run = emptyRun({ car: 'nomad', squad: 40 });
    run.packs.spawn(0, 170, 30);
    const events = play(run, 1500);
    expect(run.squad.radius).toBe(0);
    expect(run.stats.damage.squad ?? 0).toBe(0);
    expect(run.car.health).toBeLessThan(run.car.maxHealth);
    expect(run.squad.count).toBeLessThan(40);
    expect(run.squad.count).toBeGreaterThan(10);
    expect(eventsOf(events, 'packBeaten')).toHaveLength(1);
  });

  it('a rammer costs health even though there are no soldiers to crush', () => {
    const run = emptyRun({ car: 'nomad', squad: 0 });
    run.rammers.spawn(1e6);
    play(run, 4000);
    expect(run.car.health).toBe(run.car.maxHealth - RAMMER.carDamage);
  });

  it('pays for barricades with cells, and ignores powers that need soldiers', () => {
    const run = emptyRun({ car: 'nomad', squad: 40, startMs: 60_000, powers: new Map([['molotovs', 3]]) });
    expect(run.powers.owned).toEqual([]);
    play(run, 30_000);
    expect(run.result).toMatchObject({ reason: 'finished' });
    expect(run.result!.linesBroken).toBeGreaterThan(4);
    expect(run.squad.count).toBe(0);
  });

  it('spare cells of a full gun repair the car', () => {
    const run = emptyRun({ car: 'nomad', squad: 60 });
    run.car.damage(50);
    run.gates.spawn(5, addPanel(20), addPanel(20));
    play(run, 100);
    expect(run.car.health).toBeCloseTo(run.car.maxHealth - 50 + 14);
  });
});
