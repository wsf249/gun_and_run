import { describe, expect, it } from 'vitest';
import { CRATE, RAMMER, SQUAD } from '../../../src/sim/content/combat';
import { RIFLE, SQUAD_CORE_SLOTS, slotOffset } from '../../../src/sim/geometry';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { Squad } from '../../../src/sim/run/Squad';
import { addPanel, emptyRun, eventsOf, play, withPower } from '../../helpers/runHelpers';

const RAIDER_HEALTH = SPRINT.raiderHealth[0]![1];

describe('squad', () => {
  it('stays whole and within 0 and the cap', () => {
    const squad = new Squad(10.7, 60, true);
    expect(squad.count).toBe(10);
    expect(squad.add(55)).toBe(5);
    expect(squad.remove(100)).toBe(60);
    expect([squad.count, squad.peak]).toEqual([0, 60]);
  });

  it('gets wider with more soldiers', () => {
    const widths = [1, 10, 30, 60].map((n) => new Squad(n, 60, true).radius);
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(widths[3]!).toBeGreaterThan(widths[1]! * 1.5);
  });

  it('40 soldiers fire about as much as the car', () => {
    const run = emptyRun({ squad: 40 });
    const wall = addPanel(1, { costPerPoint: 1e9 });
    run.gates.spawn(900, wall, wall);
    play(run, 2800);
    const { car, squad } = run.stats.damage;
    expect(car! / squad!).toBeGreaterThan(0.7);
    expect(car! / squad!).toBeLessThan(1.1);
  });

  it('every shot leaves the rifle of a soldier who is there, all of them take turns, and more soldiers fire more', () => {
    const shotsOf = (soldiers: number): number[] => {
      const run = emptyRun({ squad: soldiers });
      const shooters: number[] = [];
      for (let i = 0; i < 180; i++) {
        const known = new Set(run.guns.bullets);
        const events = play(run, 1);
        shooters.push(...eventsOf(events, 'squadShot').map((e) => e.soldier));
        for (const bullet of run.guns.bullets) {
          if (known.has(bullet) || bullet.shooter !== 'squad') continue;
          const place = slotOffset(bullet.soldier, SQUAD_CORE_SLOTS);
          expect(bullet.x).toBeCloseTo(run.car.x + place.x + RIFLE.x, 6);
          expect(bullet.soldier).toBeLessThan(soldiers);
        }
      }
      return shooters;
    };
    const [few, many] = [shotsOf(5), shotsOf(50)];
    expect(new Set(few).size).toBe(5);
    expect(new Set(many).size).toBe(50);
    expect(many.length).toBeGreaterThan(few.length * 3);
  });

  it('shots come from all over the crowd at any size, never from one corner for long', () => {
    for (let soldiers = 10; soldiers <= 80; soldiers += 5) {
      const run = emptyRun({ car: 'mule', squad: soldiers });
      const places = eventsOf(play(run, 2500), 'squadShot').map((e) => slotOffset(e.soldier, SQUAD_CORE_SLOTS));
      const lopsided = places.slice(5).map((_, i) => {
        const six = places.slice(i, i + 6);
        return Math.hypot(six.reduce((n, p) => n + p.x, 0), six.reduce((n, p) => n + p.z, 0)) / 6;
      });
      expect(lopsided.reduce((a, b) => a + b) / lopsided.length).toBeLessThan(run.squad.radius * 0.6);
    }
  });

  it('never fills the road with bullets, whatever speeds it up: shots get stronger instead', () => {
    const run = withPower('war_drums', 3, { squad: 60 });
    run.squad.startOverdrive(60, 2);
    const shots = eventsOf(play(run, 1000), 'squadShot').length;
    expect(shots).toBeLessThanOrEqual(SQUAD.mostShots + 2);
    expect(run.guns.bullets.length).toBeLessThan(110);
  });

  it('a car without soldiers has no squad fire', () => {
    const run = emptyRun({ car: 'nomad', squad: 40 });
    expect(eventsOf(play(run, 1000), 'squadShot')).toHaveLength(0);
  });
});

/** 280 ms. */
const REACTION_STEPS = 17;

/** Packs right in front of the squad, so shots hardly matter. */
describe('raider packs', () => {
  it('trade one for one over about half a second', () => {
    const run = emptyRun({ squad: 40 });
    run.packs.spawn(0, 170, 30);
    const start = run.timeMs;
    while (run.packs.list.length > 0) play(run, 10);
    expect(run.timeMs - start).toBeLessThan(700);
    const shot = Math.floor(Object.values(run.stats.damage).reduce((a, b) => a + b, 0) / RAIDER_HEALTH);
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
    doomed.packs.spawn(0, 260, 60);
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

  /** Soldiers lost by someone with a human reaction time who waits on one side and crosses over once the raiders are this close. */
  const dodging = (crossAt: number): number => {
    const run = emptyRun({ squad: 20 });
    run.packs.spawn(-165, 900, 40);
    let x = -250;
    for (let late = REACTION_STEPS; run.packs.list.length > 0; ) {
      if (run.packs.list.some((pack) => pack.z < crossAt)) late -= 1;
      if (late < 0) x += Math.min(14, 280 - x);
      play(run, 1, x);
    }
    return 20 - run.squad.count;
  };

  it('can be dodged by a swerve at the right moment, not by crossing too early or too late', () => {
    expect(dodging(350)).toBe(0);
    expect(dodging(150)).toBeGreaterThan(8);
    expect(dodging(650)).toBeGreaterThan(5);
  });

  it('only those who reach the squad fight; the rest run past and leave it alone', () => {
    const run = emptyRun({ squad: 20 });
    run.packs.spawn(150, 160, 30);
    const [pack] = run.packs.list;
    const events = play(run, 2500);
    const [parted] = eventsOf(events, 'packParted');
    expect(parted).toMatchObject({ id: pack!.id, left: null });
    expect(parted!.met + parted!.right!.count).toBeLessThanOrEqual(30);
    expect(parted!.right!.count).toBeGreaterThan(3);
    const lost = 20 - run.squad.count;
    expect(lost).toBeGreaterThan(0);
    expect(lost).toBeLessThanOrEqual(parted!.met);
    expect(run.packs.list.every(({ stance }) => stance === 'passing')).toBe(true);
  });

  it('parting never makes or loses a raider', () => {
    for (const x of [-200, -90, 0, 60, 170]) {
      const run = emptyRun({ squad: 12 });
      run.packs.spawn(x, 200, 60);
      const total = (): number => run.stats.kills + run.packs.list.reduce((n, pack) => n + pack.count, 0);
      for (let i = 0; i < 90; i++) {
        play(run, 1);
        expect(total()).toBe(60);
      }
    }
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
    const order = events.map((e) => e.type).filter((t) => ['warning', 'charging', 'vehicleHit'].includes(t));
    expect(order).toEqual(['warning', 'charging', 'vehicleHit']);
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
