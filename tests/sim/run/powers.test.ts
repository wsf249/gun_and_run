import { describe, expect, it } from 'vitest';
import { ALL_POWER_IDS, POWERS, POWER_TIERS, type PowerId } from '../../../src/sim/content/powers';
import type { Run } from '../../../src/sim/run/Run';
import { addPanel, emptyRun, eventsOf, play, withPower } from '../../helpers/runHelpers';
import { TestTargets } from '../../helpers/TestTargets';

const total = (events: readonly { count: number }[]): number => events.reduce((n, e) => n + e.count, 0);
/** Out of reach of the guns, which fire straight up the road from the other side. */
const AWAY = 300;
const SIDE = -250;

/** Soldiers left after a fight that starts right in front of the squad. */
function clash(run: Run, raiders = 40): number {
  run.packs.spawn(0, 170, raiders);
  play(run, 1500);
  return run.squad.count;
}

describe('attacks, each counted under its own name', () => {
  const HITS_AWAY: readonly PowerId[] = ['tesla_coil', 'mortar_crew', 'sharpshooters', 'side_guns', 'drone_wingman', 'emp_pulse'];
  it.each(HITS_AWAY)('%s hurts a pack the guns are not aimed at', (id) => {
    const run = withPower(id, 2, { squad: 20 });
    run.packs.spawn(SIDE, 700, 20);
    play(run, 1700, AWAY);
    expect(run.stats.damage[id]).toBeGreaterThan(30);
    expect(run.stats.damage.car ?? 0).toBe(0);
  });

  const HITS_AHEAD: readonly PowerId[] = [
    'saw_blades', 'oil_fire', 'volatile_cargo', 'nitro_lance', 'ram_plate', 'war_drums',
    'last_stand', 'molotovs', 'extra_barrel', 'ricochet',
  ];
  it.each(HITS_AHEAD)('%s adds its own damage to a fight straight ahead', (id) => {
    for (const level of [1, 3]) {
      const run = withPower(id, level, { squad: 20, seed: 2 });
      run.packs.spawn(0, 600, 50);
      play(run, 3500);
      expect(run.stats.damage[id], `level ${level}`).toBeGreaterThan(10);
    }
  });

  it('every power does something in the charge or has a better use before it', () => {
    const useless = ALL_POWER_IDS.filter((id) => {
      const lines = (run: Run): number => {
        play(run, 30_000);
        return run.result!.score;
      };
      const start = { squad: 30, startMs: 60_000 };
      return lines(withPower(id, 3, start)) < lines(emptyRun(start));
    });
    expect(useless).toEqual([]);
  });
});

describe('plating', () => {
  it('takes a whole smash, then recharges', () => {
    const run = withPower('plating', 1, { squad: 20 });
    play(run, 50);
    expect(run.guard.plates).toBe(1);
    run.rammers.spawn(1e6);
    const events = play(run, 4000);
    expect(eventsOf(events, 'blocked')).toHaveLength(1);
    expect([run.squad.count, run.car.health, run.guard.plates]).toEqual([20, 100, 0]);
    expect(run.effects.chargeOf('plating')).toBeLessThan(0.5);
    play(run, POWER_TIERS.plating[0].rechargeMs);
    expect(run.guard.plates).toBe(1);
  });

  it('at level 3 a broken plate sprays shrapnel, and at any level it softens a barricade', () => {
    const run = withPower('plating', 3, { squad: 20 });
    play(run, 50);
    run.packs.spawn(SIDE + 60, 60, 10);
    run.soldiers.smash({ cause: 'bomb', soldiers: 5, carDamage: 5, x: 0, z: 0 });
    expect(run.stats.damage.plating).toBeGreaterThan(100);

    const lossAtFirstLine = (charging: Run): number =>
      eventsOf(play(charging, 1200), 'barricadeBroken')[0]!.cost;
    const start = { squad: 40, startMs: 60_000 };
    expect(lossAtFirstLine(withPower('plating', 1, start))).toBeLessThan(lossAtFirstLine(emptyRun(start)));
  });
});

describe('saw blades', () => {
  it('cut only what is close, and further out at level 3', () => {
    const hurt = (level: number, gap: number): number => {
      const run = withPower('saw_blades', level, { squad: 0 });
      new TestTargets(run).put('vehicle', -(40 + gap), 0);
      play(run, 500);
      return run.stats.damage.saw_blades ?? 0;
    };
    expect([hurt(1, 40) > 0, hurt(1, 120) > 0, hurt(2, 120) > 0, hurt(3, 110) > 0]).toEqual([true, false, false, true]);
  });
});

describe('fire', () => {
  it('oil patches keep burning whoever stands in them at the promised rate', () => {
    const run = emptyRun({ squad: 0 });
    const target = new TestTargets(run).put('vehicle', SIDE, 700);
    run.effects.fires.light({ x: SIDE, z: 700 }, { radius: 60, dps: 50, lastMs: 1000 }, 'oil_fire', false);
    play(run, 3000, AWAY);
    expect(target.status.burns).toHaveLength(0);
    expect(run.stats.damage.oil_fire).toBeGreaterThan(30);
    expect(run.stats.damage.oil_fire).toBeLessThan(80);
  });

  it('spreads to a neighbour only at level 3', () => {
    const burning = (spreads: boolean): boolean => {
      const run = emptyRun({ squad: 0 });
      const targets = new TestTargets(run);
      targets.put('vehicle', SIDE, 700);
      const neighbour = targets.put('vehicle', SIDE + 190, 700);
      run.effects.fires.light({ x: SIDE, z: 700 }, { radius: 60, dps: 50, lastMs: 1000 }, 'oil_fire', spreads);
      play(run, 600, AWAY);
      return neighbour.status.burns.length > 0;
    };
    expect([burning(false), burning(true)]).toEqual([false, true]);
  });

  it('level 3 molotovs come two at a time', () => {
    for (const [level, bottles] of [[2, 1], [3, 2]] as const) {
      const run = withPower('molotovs', level, { squad: 20 });
      run.packs.spawn(0, 600, 60);
      expect(eventsOf(play(run, 400), 'lobbed').filter((e) => e.what === 'molotov')).toHaveLength(bottles);
    }
  });
});

describe('volatile cargo', () => {
  it('mines wait for a foe, and at level 3 set each other off', () => {
    const blasts = (level: number): number => {
      const run = withPower('volatile_cargo', level, { squad: 0 });
      const mines = run.effects.mines.list;
      for (const x of [SIDE, SIDE + 200]) {
        mines.push({ id: run.ctx.nextId(), x, z: 700, prevX: x, prevZ: 700, armMs: 0, chainMs: null, damage: 50 });
      }
      play(run, 100, AWAY);
      expect(mines).toHaveLength(2);
      new TestTargets(run).put('vehicle', SIDE - 40, 650);
      return eventsOf(play(run, 400, AWAY), 'explosion').length;
    };
    expect([blasts(2), blasts(3)]).toEqual([1, 2]);
  });
});

describe('nitro lance', () => {
  it('follows the car, reaches further at level 3 and leaves things burning', () => {
    const run = withPower('nitro_lance', 1, { squad: 0 });
    const targets = new TestTargets(run);
    const far = targets.put('vehicle', AWAY - 30, 800);
    targets.put('vehicle', -100, 300);
    play(run, 100, 0);
    expect(run.effects.lance.burnMs).toBeGreaterThan(0);
    play(run, 600, -100);
    expect(run.stats.damage.nitro_lance).toBeGreaterThan(50);

    const long = withPower('nitro_lance', 3, { squad: 0 });
    const reached = new TestTargets(long).put('vehicle', 0, 800);
    play(long, 500);
    expect(reached.status.burns).toHaveLength(1);
    expect(far.status.burns).toHaveLength(0);
  });
});

describe('stuns, slows and disarming', () => {
  it('a level 3 Tesla Coil stuns', () => {
    const run = withPower('tesla_coil', 3);
    run.packs.spawn(SIDE, 800, 20);
    play(run, 100, AWAY);
    expect(run.packs.list[0]!.status.stunnedMs).toBeGreaterThan(300);
  });

  it('an EMP Pulse slows a pack by its share', () => {
    const travelled = (run: Run): number => {
      run.packs.spawn(SIDE, 700, 20);
      play(run, 1000, AWAY);
      return 700 - run.packs.list[0]!.z;
    };
    expect(travelled(withPower('emp_pulse', 1)) / travelled(emptyRun())).toBeCloseTo(0.55, 1);
  });

  it('only the level 3 pulse disarms vehicles, and a disarmed rammer rolls through harmlessly', () => {
    const lost = (level: number): number => {
      const run = withPower('emp_pulse', level, { squad: 20 });
      run.rammers.spawn(1e6);
      play(run, 1600);
      const [rammer] = run.rammers.list;
      expect(rammer!.status.disarmedMs > 0).toBe(level === 3);
      rammer!.z = 200;
      play(run, 1200);
      return 20 - run.squad.count;
    };
    expect(lost(3)).toBe(0);
    expect(lost(1)).toBeGreaterThan(0);
  });
});

describe('salvage crew', () => {
  it('repairs per kill, no faster than its cap, and stores the rest only at level 3', () => {
    for (const [level, shield] of [[2, false], [3, true]] as const) {
      const run = withPower('salvage_crew', level);
      run.car.damage(3);
      play(run, 1000);
      run.ctx.felled({ rank: 'raiders', count: 500, x: 0, z: 0, last: true });
      expect(run.car.health).toBe(100);
      expect(run.car.shield > 0).toBe(shield);
      expect(run.car.shield).toBeLessThan(6);
    }
  });

  it('the shield is spent before health', () => {
    const run = withPower('salvage_crew', 3);
    run.car.shield = 10;
    run.car.damage(15);
    expect([run.car.health, run.car.shield]).toEqual([95, 0]);
  });
});

describe('ram plate', () => {
  it('hits a pack once per run-up', () => {
    const run = withPower('ram_plate', 1, { squad: 30 });
    run.packs.spawn(0, 170, 40);
    expect(eventsOf(play(run, 1200), 'ramHit')).toHaveLength(1);
  });

  it('a rammer it kills costs nothing only at level 3', () => {
    const lost = (level: number): number => {
      const run = withPower('ram_plate', level, { squad: 20 });
      run.rammers.spawn(1e6);
      play(run, 1600);
      run.rammers.list[0]!.z = 175;
      run.rammers.list[0]!.health = 100;
      play(run, 400);
      expect(run.stats.vehiclesDestroyed).toBe(1);
      return 20 - run.squad.count;
    };
    expect([lost(2) > 0, lost(3)]).toEqual([true, 0]);
  });

  it('smashing a crate open still pays out its cards', () => {
    const run = withPower('ram_plate', 3, { squad: 20 });
    run.crates.spawn(0, 200, 1000);
    run.crates.list[0]!.health = 200;
    play(run, 1000);
    expect(run.cards).not.toBeNull();
    expect(run.squad.count).toBe(20);
  });
});

describe('squad powers', () => {
  it('Recruiter pays per kills, and for vehicles and elites at level 3', () => {
    const run = withPower('recruiter', 3, { squad: 0 });
    run.ctx.felled({ rank: 'raiders', count: 13, x: 0, z: 500, last: false });
    expect(run.squad.count).toBe(2);
    run.ctx.felled({ rank: 'vehicle', count: 1, x: 0, z: 500, last: true });
    expect(run.squad.count).toBe(6);
    run.ctx.felled({ rank: 'elite', count: 1, x: 0, z: 500, last: true });
    expect(run.squad.count).toBe(16);
  });

  it('Field Medic returns its share of soldiers lost in fights', () => {
    const run = withPower('field_medic', 2, { squad: 40 });
    run.packs.spawn(0, 170, 30);
    const events = play(run, 3000);
    const lost = total(eventsOf(events, 'soldiersLost'));
    expect(total(eventsOf(events, 'soldiersGained'))).toBe(Math.floor(lost * POWER_TIERS.field_medic[1].share));
  });

  it('Last Stand and Riot Shields make the same clash cost fewer soldiers', () => {
    const plain = clash(emptyRun({ squad: 40 }));
    expect(clash(withPower('last_stand', 2, { squad: 40 }))).toBeGreaterThan(plain + 5);
    expect(clash(withPower('riot_shields', 2, { squad: 40 }))).toBe(plain + POWER_TIERS.riot_shields[1].absorbs);
  });

  it('level 3 Last Stand slows', () => {
    const run = withPower('last_stand', 3, { squad: 40 });
    run.packs.spawn(0, 170, 40);
    run.packs.spawn(SIDE, 200, 40);
    play(run, 250);
    expect(run.packs.list.some((p) => p.status.slowMs > 0)).toBe(true);
  });

  it('only level 3 shields stop bullets', () => {
    for (const [level, left] of [[2, 18], [3, 20]] as const) {
      const run = withPower('riot_shields', level, { squad: 20 });
      run.soldiers.smash({ cause: 'shot', soldiers: 2, carDamage: 0, x: 0, z: 0 });
      expect(run.squad.count).toBe(left);
    }
  });

  it('War Drums raise everyone’s fire, a big squad’s most, and the surplus is theirs', () => {
    const damage = (run: Run) => {
      // As wide as the road, so that no shot is wasted.
      const wall = addPanel(1, { costPerPoint: 1e9 });
      run.gates.spawn(900, wall, wall);
      play(run, 2800);
      return run.stats.damage;
    };
    const plain = damage(emptyRun({ squad: 40 }));
    const drums = damage(withPower('war_drums', 2, { squad: 40 }));
    const { fireRate, perSoldier, carRate } = POWER_TIERS.war_drums[1];
    const surplus = plain.squad! * (fireRate + perSoldier * 40) + plain.car! * carRate;
    expect(drums.war_drums! / surplus).toBeCloseTo(1, 0);
    expect(drums.squad! / plain.squad!).toBeCloseTo(1, 1);
    expect(drums.car! / plain.car!).toBeCloseTo(1, 1);
    expect(damage(withPower('war_drums', 2, { squad: 0 })).war_drums).toBeGreaterThan(0);
  });

  it('Sharpshooters fire one shot per ten soldiers at the toughest, and pierce at level 3', () => {
    const run = withPower('sharpshooters', 2, { squad: 40 });
    const targets = new TestTargets(run);
    targets.put('vehicle', SIDE, 300, 1000);
    targets.put('vehicle', SIDE + 200, 600, 9000);
    expect(eventsOf(play(run, 600, AWAY), 'sniperShot')).toHaveLength(4);
    expect(targets.taken.filter(({ source }) => source === 'sharpshooters').map(({ amount }) => amount)).toEqual(Array(4).fill(POWER_TIERS.sharpshooters[1].damage));
    const hits = (level: number): number => {
      const lined = withPower('sharpshooters', level, { squad: 1 });
      const row = new TestTargets(lined);
      row.put('vehicle', 0, 300, 1000);
      row.put('vehicle', 0, 600, 9000);
      play(lined, 60);
      return row.taken.filter(({ source }) => source === 'sharpshooters').length;
    };
    expect([hits(2), hits(3)]).toEqual([1, 2]);
  });
});

describe('gun powers', () => {
  it('Extra Barrel adds its share whatever the car', () => {
    for (const car of ['rustbucket', 'mule', 'longhorn', 'nomad'] as const) {
      const run = withPower('extra_barrel', 3, { car, squad: 0 });
      run.crates.spawn(0, 900, 1e9);
      play(run, 2800);
      expect(run.stats.damage.extra_barrel! / run.stats.damage.car!, car).toBeCloseTo(POWER_TIERS.extra_barrel[2].damageShare, 1);
    }
  });

  it('Ricochet finds another enemy, and bounces twice at level 3', () => {
    for (const [level, others] of [[1, 1], [3, 2]] as const) {
      const run = withPower('ricochet', level, { squad: 0 });
      const targets = new TestTargets(run);
      targets.put('vehicle', 0, 400);
      targets.put('vehicle', 180, 400);
      targets.put('vehicle', -200, 420);
      play(run, 900);
      expect(targets.list.slice(1).filter((t) => t.health < t.maxHealth)).toHaveLength(others);
    }
  });

  it('Executioner works on tough targets only, and finishes weakened elites at level 3', () => {
    const run = withPower('executioner', 3, { squad: 0 });
    const targets = new TestTargets(run);
    const elite = targets.put('elite', 0, 300, 1000);
    elite.health = 104;
    play(run, 250);
    expect(elite.health).toBe(0);
    const boss = targets.put('boss', 0, 300, 1000);
    boss.health = 90;
    run.combat.hit({ group: targets, body: boss }, 10, 'car');
    expect(boss.health).toBeCloseTo(90 - 10 * 2.1, 5);
    run.packs.spawn(SIDE, 500, 20);
    run.combat.hit({ group: run.packs, body: run.packs.list[0]! }, 10, 'car');
    expect(run.packs.list[0]!.health).toBe(20 * 22 - 10);
  });
});

describe('helpers beside the car', () => {
  it('Side Guns fire at both sides at once, and shoot missiles down only at level 3', () => {
    const run = withPower('side_guns', 1, { squad: 0 });
    const targets = new TestTargets(run);
    const [left, right] = [targets.put('vehicle', -260, 350), targets.put('vehicle', 260, 350)];
    play(run, 1500);
    expect([left.health < 1e6, right.health < 1e6]).toEqual([true, true]);
    for (const [level, hit] of [[2, false], [3, true]] as const) {
      const other = withPower('side_guns', level, { squad: 0 });
      const bomb = new TestTargets(other).put('missile', 0, 300);
      play(other, 500);
      expect(bomb.health < bomb.maxHealth).toBe(hit);
    }
  });

  it('the level 3 drone blocks a hit, then needs time', () => {
    const run = withPower('drone_wingman', 3, { squad: 20 });
    play(run, 50);
    const smash = () => run.soldiers.smash({ cause: 'bomb', soldiers: 3, carDamage: 0, x: 0, z: 0 });
    expect(smash()).toBe(false);
    play(run, 500);
    expect(smash()).toBe(true);
    expect(run.squad.count).toBe(17);
    play(run, 9000);
    expect(smash()).toBe(false);
  });

  it('Mortar shells split at level 3', () => {
    for (const [level, blasts] of [[2, 1], [3, 4]] as const) {
      const run = withPower('mortar_crew', level);
      run.packs.spawn(SIDE, 800, 60);
      expect(eventsOf(play(run, 1000, AWAY), 'explosion')).toHaveLength(blasts);
    }
  });
});

describe('boosts and texts', () => {
  it('Hot Loads raise all damage by 5%, and every power has an icon ring value', () => {
    const run = emptyRun({ squad: 0, unlocked: [] });
    run.crates.spawn(0, 300, 1);
    play(run, 1000);
    const index = run.cards!.findIndex((c) => c.id === 'damage');
    run.choose(index);
    expect(run.powers.damageBoost).toBeCloseTo(1.05);
    const target = new TestTargets(run).put('vehicle', 0, 300);
    run.combat.hit({ group: run.combat['groups'].at(-1)!, body: target }, 100, 'car');
    expect(1e6 - target.health).toBeCloseTo(105);
    for (const id of ALL_POWER_IDS) {
      const charge = withPower(id, 3).effects.chargeOf(id);
      expect(charge >= 0 && charge <= 1, id).toBe(true);
    }
  });

  it('card texts are short enough for one line', () => {
    for (const id of ALL_POWER_IDS) {
      for (const line of POWERS[id].effect) expect(line.length, line).toBeLessThanOrEqual(40);
    }
  });
});
