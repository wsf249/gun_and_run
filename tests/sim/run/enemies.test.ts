import { describe, expect, it } from 'vitest';
import { BOMB, BOMBER, CHAIN_PAIR, DRUM_TRUCK, HAZARDS, SHIELD_TRUCK } from '../../../src/sim/content/enemies';
import { ROAD_HALF_WIDTH, SQUAD_CORE_SLOTS, slotOffset } from '../../../src/sim/geometry';
import { Formation } from '../../../src/sim/run/Formation';
import type { Run } from '../../../src/sim/run/Run';
import { EMPTY_ROAD, emptyRun, eventsOf, play, withPower } from '../../helpers/runHelpers';

const TOUGH = 1e6;

describe('shield truck', () => {
  /** Steps until the truck stands in front of the car, then puts it exactly there. */
  const facing = (run: Run) => {
    run.shieldTrucks.spawn(0, TOUGH);
    play(run, 3500);
    return run.shieldTrucks.list[0]!;
  };

  it('takes shots from ahead on its plate and none on its body', () => {
    const run = emptyRun({ squad: 30 });
    const truck = facing(run);
    expect(truck.phase).toBe('holding');
    expect(truck.plate).toBeLessThan(truck.maxPlate);
    expect(truck.health).toBe(truck.maxHealth);
  });

  it('shows its side while it turns to follow the car', () => {
    const run = emptyRun({ squad: 30 });
    const truck = facing(run);
    let hurtWhileTurning = 0;
    for (let i = 0; i < 180; i++) {
      const before = truck.health;
      const covered = run.shieldTrucks.covered(truck);
      play(run, 1, i % 90 < 45 ? 90 : -20);
      if (truck.health < before) {
        expect(covered).toBe(false);
        hurtWhileTurning += 1;
      }
    }
    expect(hurtWhileTurning).toBeGreaterThan(5);
  });

  it('blasts reach round the plate, and so does a rail', () => {
    for (const car of ['mule', 'nomad'] as const) {
      const run = emptyRun({ squad: 0, car });
      const truck = facing(run);
      expect(truck.health, car).toBeLessThan(truck.maxHealth);
      expect(truck.plate, car).toBe(truck.maxPlate);
    }
  });

  it('loses the plate to enough fire, then the body takes it', () => {
    const run = emptyRun({ squad: 40 });
    run.shieldTrucks.spawn(0, 300);
    const events = play(run, 8000);
    expect(eventsOf(events, 'plateBroken')).toHaveLength(1);
    expect(run.stats.killsByKind.shieldTruck).toBe(1);
  });

  it('warns before it charges, and only hits who stays', () => {
    const outcome = (dodge: number) => {
      const run = emptyRun({ squad: 20 });
      run.shieldTrucks.spawn(0, TOUGH);
      const events = [...play(run, SHIELD_TRUCK.holdMs + 1500)];
      const target = run.shieldTrucks.list[0]!;
      while (target.phase !== 'warning') events.push(...play(run, 1));
      const warned = run.timeMs;
      while (target.phase === 'warning') events.push(...play(run, 1));
      expect(run.timeMs - warned).toBeGreaterThan(SHIELD_TRUCK.warnMs - 50);
      events.push(...play(run, 2500, dodge));
      return { lost: 20 - run.squad.count, hits: eventsOf(events, 'vehicleHit').length };
    };
    expect(outcome(280)).toEqual({ lost: 0, hits: 0 });
    const stayed = outcome(0);
    expect(stayed.hits).toBe(1);
    expect(stayed.lost).toBeGreaterThan(3);
  });
});

describe('chain pair', () => {
  it('sweeps the two lanes under the chain and leaves the third alone', () => {
    const swept = (x: number) => {
      const run = emptyRun({ squad: 20 });
      run.chainPairs.spawn('right', TOUGH);
      play(run, 6000, x);
      return 20 - run.squad.count;
    };
    expect(swept(-100)).toBe(CHAIN_PAIR.soldiers);
    expect(swept(250)).toBe(0);
  });

  it('a big squad has to hug the edge of the road where a small one passes easily', () => {
    const lost = (squad: number, x: number) => {
      const run = emptyRun({ squad });
      run.chainPairs.spawn('right', TOUGH);
      play(run, 6000, x);
      return squad - run.squad.count;
    };
    expect(lost(10, 200)).toBe(0);
    expect(lost(60, 200)).toBeGreaterThan(0);
    expect(lost(60, 285)).toBe(0);
  });

  it('drops the chain when either car dies', () => {
    const run = emptyRun({ squad: 20 });
    run.chainPairs.spawn('right', TOUGH);
    play(run, 600);
    const [left] = run.chainPairs.list;
    run.combat.hit({ group: run.chainPairs, body: left! }, 1e9, 'car');
    const events = play(run, 5000, -100);
    expect(eventsOf(events, 'chainSnapped')).toHaveLength(1);
    expect(run.squad.count).toBe(20);
  });
});

describe('bomber', () => {
  it('marks where the car is and leaves time to walk away', () => {
    const run = emptyRun({ squad: 20 });
    run.bombers.spawn(-220, TOUGH);
    while (run.bombs.list.length === 0) play(run, 1, 100);
    const [bomb] = run.bombs.list;
    expect(bomb!.toX).toBeCloseTo(100, 0);
    expect(bomb!.leftMs).toBeGreaterThan(1200);
    const events = play(run, BOMB.flightMs + 50, -200);
    expect(eventsOf(events, 'bombLanded')).toHaveLength(1);
    expect(run.squad.count).toBe(20);
  });

  it('costs who stays, throws a fixed number and then leaves', () => {
    const run = emptyRun({ squad: 40 });
    run.bombers.spawn(-220, TOUGH);
    const events = play(run, 25_000, 150);
    expect(eventsOf(events, 'bombThrown')).toHaveLength(BOMBER.throws);
    expect(run.squad.count).toBe(40 - BOMBER.throws * BOMB.soldiers);
    expect(run.bombers.list).toHaveLength(0);
  });

  it('level 3 side guns shoot its bombs down', () => {
    const run = withPower('side_guns', 3, { squad: 20 });
    run.bombs.throw({ x: 0, z: 500 }, 0);
    const events = play(run, BOMB.flightMs + 100);
    expect(eventsOf(events, 'bombShotDown')).toHaveLength(1);
    expect(eventsOf(events, 'bombLanded')).toHaveLength(0);
  });
});

describe('drum truck', () => {
  const travelled = (setup: (run: Run) => void): number => {
    const run = emptyRun({ squad: 0 });
    setup(run);
    play(run, 100, 280);
    run.packs.spawn(-280, 900, 60);
    const [pack] = run.packs.list;
    play(run, 1000, 280);
    return 900 - pack!.z;
  };

  it('makes raiders run faster only while it drums', () => {
    const plain = travelled(() => {});
    const rallied = travelled((run) => run.drumTrucks.spawn(280, TOUGH, 5));
    expect(rallied - plain).toBeCloseTo(DRUM_TRUCK.runSpeed, -1);
    const stunned = travelled((run) => {
      run.drumTrucks.spawn(280, TOUGH, 5);
      run.drumTrucks.list[0]!.status.disarmedMs = 1e6;
    });
    expect(stunned).toBeCloseTo(plain, 0);
  });

  it('calls more raiders until it leaves', () => {
    const run = emptyRun({ squad: 0, godMode: true });
    run.drumTrucks.spawn(0, TOUGH, 6);
    let called = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 1200; i++) {
      play(run, 1, 280);
      for (const pack of run.packs.list) {
        if (seen.has(pack.id)) continue;
        seen.add(pack.id);
        called += 1;
      }
    }
    expect(called).toBeGreaterThanOrEqual(3);
    expect(run.drumTrucks.list).toHaveLength(0);
  });
});

describe('road hazards', () => {
  const throughGap = (squad: number, room: number, x = 0): number => {
    const run = emptyRun({ squad });
    run.hazards.gap(0, 300, room / 2);
    play(run, 3000, x);
    return squad - run.squad.count;
  };

  it('a gap costs the soldiers who stand outside it', () => {
    const outside = Array.from({ length: 60 }, (_, i) => Math.abs(slotOffset(i, SQUAD_CORE_SLOTS).x)).filter((x) => x > 80).length;
    expect(outside).toBeGreaterThan(5);
    // Others step into the first ones' places, so the second wall may meet a few less.
    expect(outside - throughGap(60, 160)).toBeLessThanOrEqual(2);
    expect(throughGap(60, 160)).toBeLessThanOrEqual(outside);
  });

  it('is free for a small squad and dearer the bigger it gets', () => {
    const lost = [5, 15, 30, 45, 60].map((n) => throughGap(n, 170));
    expect(lost[0]).toBe(0);
    expect(lost[1]).toBe(0);
    expect(lost).toEqual([...lost].sort((a, b) => a - b));
    expect(lost[4]).toBeGreaterThan(lost[2]!);
  });

  it('missing the gap altogether hurts the car as well', () => {
    const run = emptyRun({ squad: 20 });
    run.hazards.gap(200, 300, 80);
    play(run, 3000, -150);
    expect(run.car.health).toBe(100 - HAZARDS.barrier.carDamage);
    expect(run.squad.count).toBe(0);
  });

  it('wrecks can be steered round or shot apart', () => {
    const run = emptyRun({ squad: 10 });
    run.hazards.wreck(0, 700, TOUGH);
    play(run, 5000, 250);
    expect(run.squad.count).toBe(10);
    run.hazards.wreck(250, 700, 200);
    expect(eventsOf(play(run, 3000, 250), 'hazardDestroyed')).toHaveLength(1);
  });

  it('a mine goes off once, and one that is shot first does nothing', () => {
    const run = emptyRun({ squad: 20 });
    run.hazards.mine(0, 200, TOUGH);
    const events = play(run, 2500);
    expect(eventsOf(events, 'hazardHit')).toHaveLength(1);
    expect(run.squad.count).toBe(20 - HAZARDS.mine.soldiers);
    run.hazards.mine(0, 800, 200);
    play(run, 4500);
    expect(run.squad.count).toBe(20 - HAZARDS.mine.soldiers);
  });
});

describe('raider variants', () => {
  it('leapers jump aside, and bullets pass under them', () => {
    const run = emptyRun({ squad: 0 });
    run.packs.spawn(0, 850, 30, 'leaper');
    const [pack] = run.packs.list;
    let airborne = 0;
    let lastX = pack!.x;
    let moved = 0;
    for (let i = 0; i < 180; i++) {
      play(run, 1, 280);
      moved += Math.abs(pack!.x - lastX);
      lastX = pack!.x;
      if (pack!.airMs <= 0) continue;
      airborne += 1;
      expect(run.packs.halfDepthAt(pack!, pack!.x)).toBe(0);
    }
    expect(airborne).toBeGreaterThan(20);
    expect(moved).toBeGreaterThan(150);
    expect(Math.abs(pack!.x)).toBeLessThan(ROAD_HALF_WIDTH);
  });

  it('weavers sway from side to side and count as their own kind', () => {
    const run = emptyRun({ squad: 60 });
    run.packs.spawn(0, 1000, 6, 'weaver');
    const [pack] = run.packs.list;
    const xs: number[] = [];
    while (run.packs.list.length > 0) {
      play(run, 1, 0);
      xs.push(pack!.x);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(60);
    expect(run.stats.killsByKind).toEqual({ weaver: 6 });
  });
});

it('harm scales blows, and nothing hurts while a boss is blowing up', () => {
  const run = emptyRun({ squad: 40 });
  run.ctx.safe = true;
  run.soldiers.smash({ cause: 'bomb', soldiers: 5, carDamage: 20, x: 0, z: 0 });
  expect([run.squad.count, run.car.health]).toEqual([40, 100]);
});

it('a harder sweep takes more soldiers, but never more than stand in the way', () => {
  const lost = (squad: number, harm: number, halfWidth: number) => {
    const run = emptyRun({ squad, mode: { ...EMPTY_ROAD, harm } });
    const inTheWay = new Formation(run.car, run.squad).soldiersBetween(-halfWidth, halfWidth);
    run.soldiers.sweep({ cause: 'hazard', left: -halfWidth, right: halfWidth, z: 0, most: 8, carDamage: 0 });
    return { inTheWay, fell: squad - run.squad.count };
  };
  const few = lost(20, 2, 20);
  expect(few.inTheWay).toBeGreaterThan(0);
  expect(few.inTheWay).toBeLessThan(8);
  expect(few.fell).toBe(few.inTheWay);
  expect(lost(60, 1, 200).fell).toBe(8);
  expect(lost(60, 2, 200).fell).toBe(16);
});
