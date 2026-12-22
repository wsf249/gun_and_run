import { describe, expect, it } from 'vitest';
import { CRATE, PACK, RAMMER } from '../../../src/sim/content/combat';
import { getCar } from '../../../src/sim/content/cars';
import { Squad } from '../../../src/sim/run/Squad';
import { emptyRun, eventsOf, play, withPower } from '../../helpers/runHelpers';

const total = (events: readonly { count: number }[]): number => events.reduce((n, e) => n + e.count, 0);

describe('squad', () => {
  it('stays whole and within 0 and the cap', () => {
    const squad = new Squad(10.7, 60);
    expect(squad.count).toBe(10);
    expect(squad.add(55)).toBe(5);
    expect(squad.remove(100)).toBe(60);
    expect([squad.count, squad.peak]).toEqual([0, 60]);
  });

  it('gets wider with more soldiers', () => {
    const widths = [1, 10, 30, 60].map((n) => new Squad(n, 60).radius);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(widths[3]!).toBeGreaterThan(widths[1]! * 1.5);
  });

  it('40 soldiers fire as much as the car', () => {
    const run = emptyRun({ squad: 40 });
    run.crates.spawn(0, 900, 1e9);
    run.step(1000 / 60, { targetX: 0 });
    play(run, 2800);
    const { car, squad } = run.stats.damage;
    expect(car! / squad!).toBeGreaterThan(0.85);
    expect(car! / squad!).toBeLessThan(1.15);
    const { gun } = getCar('rustbucket');
    expect(gun.barrels * gun.volleysPerSecond * gun.damage).toBeCloseTo(87, 0);
  });
});

/** Packs right in front of the squad, so shots hardly matter. */
describe('raider packs', () => {
  it('trade one for one over about half a second', () => {
    const run = emptyRun({ squad: 40 });
    run.packs.spawn(0, 170, 30);
    const start = run.timeMs;
    while (run.packs.list.length > 0) play(run, 10);
    expect(run.timeMs - start).toBeLessThan(700);
    const shot = Math.floor(Object.values(run.stats.damage).reduce((a, b) => a + b, 0) / PACK.health);
    expect(40 - run.squad.count + shot).toBeGreaterThanOrEqual(28);
    expect(40 - run.squad.count + shot).toBeLessThanOrEqual(31);
    expect(run.stats.kills).toBe(30);
    expect(run.car.health).toBe(100);
  });

  it('go for the car once no soldier is left, and wreck it if there are enough', () => {
    const run = emptyRun({ squad: 0 });
    run.packs.spawn(0, 140, 12);
    play(run, 1500);
    expect(run.car.health).toBeLessThan(100);
    expect(run.car.health).toBeGreaterThan(0);
    expect(run.result).toBeNull();

    const doomed = emptyRun({ squad: 0 });
    doomed.packs.spawn(0, 140, 60);
    play(doomed, 4000);
    expect(doomed.result?.reason).toBe('wrecked');
    expect(doomed.car.health).toBe(0);
  });

  it('losing every soldier does not end the run', () => {
    const run = emptyRun({ squad: 5 });
    run.packs.spawn(0, 170, 12);
    play(run, 2000);
    expect(run.squad.count).toBe(0);
    expect(run.result).toBeNull();
  });

  it('god mode spares the car but not the squad', () => {
    const run = emptyRun({ squad: 5, godMode: true });
    run.packs.spawn(0, 170, 60);
    play(run, 5000);
    expect([run.squad.count, run.car.health]).toEqual([0, 100]);
  });

  it('can be dodged by steering away early', () => {
    const run = emptyRun();
    run.packs.spawn(-165, 500, 10);
    play(run, 5000, 300);
    expect(run.squad.count).toBe(10);
    expect(run.packs.list).toHaveLength(0);
  });
});

describe('crates', () => {
  it('crack in three stages, then offer cards and stop the clock', () => {
    const run = emptyRun();
    run.crates.spawn(0, 900, 200);
    const events = play(run, 4000);
    expect(eventsOf(events, 'crateCracked').map((e) => e.stage)).toEqual([1, 2, 3]);
    expect(run.cards).toHaveLength(3);
    const frozen = run.timeMs;
    run.step(1000, { targetX: 200 });
    expect([run.timeMs, run.car.x]).toEqual([frozen, 0]);
    run.choose(7);
    expect(run.cards).not.toBeNull();
    run.choose(1);
    expect(run.cards).toBeNull();
    expect(run.powers.owned).toHaveLength(1);
  });

  it('cost a few soldiers when they get through, or car health with none left', () => {
    const run = emptyRun();
    run.crates.spawn(0, 200, 1e6);
    play(run, 1500);
    expect(run.squad.count).toBe(10 - CRATE.soldierCost);
    expect(run.crates.list).toHaveLength(0);

    const alone = emptyRun({ squad: 0 });
    alone.crates.spawn(0, 200, 1e6);
    play(alone, 1500);
    expect(alone.car.health).toBe(100 - CRATE.carDamage);
  });

  it('a wide squad clips a crate that a small one slips past', () => {
    const lost = (squad: number): number => {
      const run = emptyRun({ squad });
      run.crates.spawn(-120, 300, 1e6);
      play(run, 3000, 0);
      return squad - run.squad.count;
    };
    expect([lost(4), lost(60)]).toEqual([0, CRATE.soldierCost]);
  });
});

describe('rammer', () => {
  it('warns first, then crushes whoever stayed in its lane, car included', () => {
    const run = emptyRun({ squad: 20 });
    run.rammers.spawn(1e6);
    const events = play(run, 4000);
    const order = events.map((e) => e.type).filter((t) => t.startsWith('rammer'));
    expect(order).toEqual(['rammerWarning', 'rammerCharging', 'rammerHit']);
    expect(run.squad.count).toBe(20 - RAMMER.soldiersCrushed);
    expect(run.car.health).toBe(100 - RAMMER.carDamage);
  });

  it('hits nobody who left the lane, and repairs the car when destroyed', () => {
    const run = emptyRun();
    run.rammers.spawn(1e6);
    play(run, 4000, 260);
    expect([run.squad.count, run.car.health, run.rammers.list.length]).toEqual([10, 100, 0]);

    run.car.damage(50);
    run.rammers.spawn(60);
    play(run, 3000, 260);
    expect(run.car.health).toBe(50 + RAMMER.repair);
  });
});

describe('powers', () => {
  it('Recruiter pays a soldier per few kills and 10 per vehicle at level 3', () => {
    const run = withPower('recruiter', 3, { squad: 0 });
    run.packs.spawn(0, 600, 6);
    expect(total(eventsOf(play(run, 1700), 'soldiersGained'))).toBe(2);
    run.rammers.spawn(40);
    expect(total(eventsOf(play(run, 1500), 'soldiersGained'))).toBe(10);
  });

  it('Field Medic returns its share of soldiers lost in fights', () => {
    const run = withPower('field_medic', 2, { squad: 40 });
    run.packs.spawn(0, 170, 30);
    const events = play(run, 3000);
    const lost = total(eventsOf(events, 'soldiersLost'));
    expect(total(eventsOf(events, 'soldiersGained'))).toBe(Math.floor(lost * 0.35));
  });

  it('Last Stand makes the same clash cost fewer soldiers', () => {
    const left = (run: ReturnType<typeof emptyRun>): number => {
      run.packs.spawn(0, 170, 40);
      play(run, 1500);
      return run.squad.count;
    };
    expect(left(withPower('last_stand', 2, { squad: 40 }))).toBeGreaterThan(left(emptyRun({ squad: 40 })) + 5);
  });

  it('War Drums and Extra Barrel raise the damage they claim to', () => {
    const damage = (run: ReturnType<typeof emptyRun>): { car: number; squad: number } => {
      run.crates.spawn(0, 900, 1e9);
      play(run, 2800);
      return { car: run.stats.damage.car!, squad: run.stats.damage.squad! };
    };
    const plain = damage(emptyRun({ squad: 40 }));
    const drums = damage(withPower('war_drums', 2, { squad: 40 }));
    const barrels = damage(withPower('extra_barrel', 1, { squad: 40 }));
    expect(drums.squad / plain.squad).toBeCloseTo(1 + 40 * 0.018, 0);
    expect(drums.car).toBeCloseTo(plain.car, 5);
    expect(barrels.car / plain.car).toBeCloseTo(1.35, 1);
  });

  it('Tesla Coil and Mortar Crew hurt packs the guns are not aimed at', () => {
    for (const id of ['tesla_coil', 'mortar_crew'] as const) {
      const run = withPower(id, 2);
      run.packs.spawn(-250, 800, 20);
      play(run, 1500, 300);
      expect(run.stats.damage[id], id).toBeGreaterThan(80);
      expect(run.stats.damage.car ?? 0).toBe(0);
    }
  });

  it('a level 3 Tesla Coil stuns', () => {
    const run = withPower('tesla_coil', 3);
    run.packs.spawn(-250, 800, 20);
    play(run, 100, 300);
    expect(run.packs.list[0]!.stunnedMs).toBeGreaterThan(300);
  });
});
