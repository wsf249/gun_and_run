import { describe, expect, it } from 'vitest';
import { ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { ALL_BOSS_IDS, BOSS_REPAIR, LANES, OVERLORD, PLOW, type BossId } from '../../../src/sim/content/enemies';
import type { ModeConfig } from '../../../src/sim/modes/types';
import type { Hive } from '../../../src/sim/run/bosses/Hive';
import type { Overlord } from '../../../src/sim/run/bosses/Overlord';
import type { Plow } from '../../../src/sim/run/bosses/Plow';
import type { TwinFangs } from '../../../src/sim/run/bosses/TwinFangs';
import { ignite } from '../../../src/sim/run/Targets';
import { Run, type RunOptions } from '../../../src/sim/run/Run';
import { playRun } from '../../../tools/balance/play';
import { EMPTY_ROAD, eventsOf, play } from '../../helpers/runHelpers';

const arena = (id: BossId, health: number, extra: Partial<ModeConfig> = {}): ModeConfig => ({
  ...EMPTY_ROAD,
  finale: null,
  lengthMs: 1000,
  meetings: [{ id, atMs: 1000, health, tempo: 1 }],
  ...extra,
});

const meet = (id: BossId, health = 1e6, options: Partial<RunOptions> = {}): Run =>
  new Run({ mode: arena(id, health), car: 'rustbucket', seed: 3, squad: 20, ...options });

/** Plays until `done`, a bounded time, and returns what happened. */
function until(run: Run, done: () => boolean, x: number | (() => number) = 0) {
  const events = [];
  for (let i = 0; i < 6000 && !done(); i++) events.push(...play(run, 1, typeof x === 'number' ? x : x()));
  expect(done()).toBe(true);
  return events;
}

/** Destroys what can be hit, as if by one enormous shot. */
const smite = (run: Run, damage = 1e9): void => {
  const [body] = run.bosses.list;
  run.combat.hit({ group: run.bosses, body: body! }, damage, 'car');
};

describe('every boss', () => {
  it('may burn to death with other parts still standing', () => {
    const run = meet('hive');
    until(run, () => run.bosses.fight?.phase === 'fighting');
    const hull = run.bosses.list.at(-1)!;
    hull.health = 1;
    ignite(hull.status, 'oil_fire', 1e6, 1000, false);
    until(run, () => run.bosses.fight?.phase === 'dying');
    expect(run.bosses.list).toHaveLength(0);
  });

  it('may fall to a plate that one of its own bullets breaks, with more of them in the air', () => {
    const run = meet('fangs', 1e6, { squad: 0, powers: new Map([['plating', 3]]) });
    until(run, () => run.bosses.fight?.phase === 'fighting');
    run.enemyShots.clear();
    for (const part of run.bosses.list) {
      part.health = 1;
      Object.assign(part, { x: run.car.x, z: 120 });
    }
    // The first two pass by, the third hits.
    for (const x of [-300, 300, run.car.x, run.car.x]) run.enemyShots.fire(x, 20, 0, 400);
    run.enemyShots.step(1000 / 60);
    expect(run.bosses.fight!.phase).toBe('dying');
    expect(run.enemyShots.list).toEqual([]);
    play(run, 500, run.car.x);
  });

  it.each(ALL_BOSS_IDS)('%s arrives, cannot be hurt on its way in, and holds the road back', (id) => {
    const run = meet(id);
    until(run, () => run.bosses.fight !== null, -200);
    const road = run.ctx.roadMs;
    smite(run);
    expect(run.bosses.fight!.phase).toBe('entering');
    until(run, () => run.bosses.fight!.phase === 'fighting', -200);
    expect(run.ctx.roadMs).toBeCloseTo(road, 5);
    expect(run.squad.count).toBe(20);
    expect(run.car.health).toBe(100);
  });

  it.each(ALL_BOSS_IDS)('%s never strikes without a warning first', (id) => {
    const run = meet(id, 1e6, { godMode: true, squad: 0 });
    let warnedAt: number | null = null;
    const gaps: number[] = [];
    for (let i = 0; i < 3000; i++) {
      for (const event of play(run, 1, Math.sin(i / 90) * 250)) {
        if (event.type === 'warning') warnedAt = run.timeMs;
        if (event.type === 'charging' || event.type === 'bombLanded' || event.type === 'bossSlammed') {
          expect(warnedAt).not.toBeNull();
          gaps.push(run.timeMs - warnedAt!);
        }
      }
    }
    expect(gaps.every((ms) => ms >= 250)).toBe(true);
    expect(warnedAt).not.toBeNull();
  });

  it.each(ALL_BOSS_IDS)('%s can always be avoided completely by a car with no squad', (id) => {
    const run = meet(id, 1e6, { squad: 0, car: 'mule' });
    // Packs are fought, not dodged, so they stay out of this.
    const spawn = run.packs.spawn.bind(run.packs);
    run.packs.spawn = () => void spawn;
    until(run, () => run.bosses.fight?.phase === 'fighting');
    let wanted = 0;
    for (let i = 0; i < 1500; i++) {
      if (i % 6 === 0) wanted = safeSpot(run, wanted);
      play(run, 1, wanted);
    }
    expect(run.car.health).toBe(run.car.maxHealth);
  });

  it.each(ALL_BOSS_IDS)('%s ends in a win, with the road cleared', (id) => {
    const run = meet(id, 400);
    const events = until(run, () => run.result !== null, () => run.bosses.list[0]?.x ?? 0);
    expect(run.result).toMatchObject({ won: true, reason: 'finished', bossLeft: null });
    expect(eventsOf(events, 'bossDying')).toHaveLength(1);
    expect(eventsOf(events, 'bossDefeated')).toHaveLength(1);
    expect(run.stats.killsByKind[id]).toBe(1);
    expect([run.bombs.list, run.enemyShots.list, run.hazards.list, run.packs.list].flat()).toHaveLength(0);
  });

  it.each(ALL_CAR_IDS)('%s with no squad beats them all in the end', (car) => {
    for (const id of ALL_BOSS_IDS) {
      const { bosses } = playRun(5, { car, squad: 0, godMode: true, mode: arena(id, id === 'overlord' ? 12_000 : 3000) });
      expect(bosses[0]!.ms, id).toBeLessThan(150_000);
    }
  });
});

/** Middle of the widest piece of road that nothing is about to hit. */
function safeSpot(run: Run, stay: number): number {
  const half = run.car.halfWidth + 6;
  const near = run.warnings.list.map(({ x, halfWidth }) => [x - halfWidth, x + halfWidth] as const);
  const bombs = run.bombs.list.map(({ toX }) => [toX - 98, toX + 98] as const);
  const lying = run.hazards.list.filter((h) => h.z > -80).map((h) => [h.x - h.halfWidth - 14, h.x + h.halfWidth + 14] as const);
  const free = (x: number): boolean => [...near, ...bombs, ...lying].every(([left, right]) => x + half < left || x - half > right);
  if (free(stay)) return stay;
  const spots = Array.from({ length: 29 }, (_, i) => -280 + i * 20).filter(free);
  return spots.sort((a, b) => Math.abs(a - run.car.x) - Math.abs(b - run.car.x))[0] ?? stay;
}

describe('The Plow', () => {
  const plow = (run: Run) => run.bosses.fight as Plow;

  it('fills two lanes with wrecks, never leaving the one you are in, and then opens its engine', () => {
    for (const x of LANES) {
      const run = meet('plow', 1e6, { godMode: true });
      until(run, () => plow(run)?.act === 'warn' && run.warnings.list.length > 0, x);
      expect(run.warnings.list.map((w) => w.x)).toContain(x);
      expect(run.warnings.list).toHaveLength(2);
      until(run, () => run.hazards.list.length > 0, x);
      expect(run.hazards.list).toHaveLength(2);
      until(run, () => plow(run).act === 'exposed', x);
      expect(run.bosses.list[0]!.armor).toBe(1);
      until(run, () => plow(run).act === 'stalk', x);
      expect(run.bosses.list[0]!.armor).toBe(PLOW.closedArmor);
    }
  });

  it('pushes twice once it is below half its health', () => {
    const run = meet('plow', 1000, { godMode: true, squad: 0 });
    until(run, () => plow(run)?.act === 'warn', 280);
    run.combat.hit({ group: run.bosses, body: run.bosses.list[0]! }, 600 / PLOW.closedArmor, 'car');
    until(run, () => plow(run).act === 'stalk', 280);
    const events = until(run, () => plow(run).act === 'exposed', 280);
    expect(eventsOf(events, 'charging')).toHaveLength(2);
  });
});

describe('Twin Fangs', () => {
  const fangs = (run: Run) => run.bosses.fight as TwinFangs;

  it('take turns, and both fire every third time with a lane left free', () => {
    const run = meet('fangs', 1e6, { godMode: true });
    const turns: number[] = [];
    let acting = false;
    for (let i = 0; i < 1500; i++) {
      play(run, 1);
      const aiming = fangs(run)?.act === 'aim';
      if (aiming && !acting && run.warnings.list.length > 0) {
        turns.push(run.warnings.list.length);
        acting = true;
      } else if (!aiming) acting = false;
    }
    expect(turns.slice(0, 6)).toEqual([1, 1, 2, 1, 1, 2]);
  });

  it('the one left over charges', () => {
    const run = meet('fangs', 2000, { godMode: true });
    until(run, () => run.bosses.fight?.phase === 'fighting');
    smite(run);
    expect(run.bosses.fight!.phase).toBe('fighting');
    until(run, () => fangs(run).act === 'charge', 280);
    until(run, () => fangs(run).act === 'return', 0);
    until(run, () => fangs(run).act === 'swap', 0);
    expect(run.bosses.list[0]!.z).toBeGreaterThan(300);
  });
});

describe('The Hive', () => {
  const hive = (run: Run) => run.bosses.fight as Hive;

  it('sends softer raiders the longer the fight drags on, so a wall of them never holds for ever', () => {
    const run = meet('hive', 1e6, { squad: 0, godMode: true });
    const { raiderHealth } = run.mode;
    until(run, () => run.bosses.fight?.phase === 'fighting');
    let last = 0;
    while (hive(run).fightMs < 90_000) {
      play(run, 100, 300);
      last = run.packs.list.at(-1)?.raiderHealth ?? last;
    }
    expect(last).toBeLessThan(raiderHealth[0]![1] / 3);
  });

  it('lets raiders out of one door after another until they are shot', () => {
    const run = meet('hive', 1e6, { godMode: true });
    until(run, () => hive(run)?.act === 'open');
    expect(run.packs.list).toHaveLength(1);
    for (let i = 0; i < 3; i++) smite(run);
    expect(hive(run).doors).toEqual(['wrecked', 'wrecked', 'wrecked']);
    expect(hive(run).open).toBe(true);
    until(run, () => run.packs.list.length === 0);
    until(run, () => hive(run).act === 'slam', 0);
    play(run, 5000);
    expect(run.packs.list).toHaveLength(0);
  });
});

describe('The Overlord', () => {
  const boss = (run: Run) => run.bosses.fight as Overlord;

  it('overtakes on the side the car is not on', () => {
    for (const x of [-200, 200]) {
      const run = meet('overlord');
      until(run, () => run.bosses.fight?.phase === 'fighting', x);
      expect([run.squad.count, run.car.health]).toEqual([20, 100]);
    }
  });

  it('is fought in three sections, each wreck rolling back past you and gates between them', () => {
    const run = meet('overlord', 1e6, { godMode: true });
    until(run, () => run.bosses.fight?.phase === 'fighting');
    const left = () => boss(run).sections.filter((s) => s.left > 0).length;
    smite(run);
    expect(left()).toBe(3);
    smite(run);
    expect([left(), boss(run).section]).toEqual([2, 1]);
    expect(boss(run).loose).not.toBeNull();
    const events = until(run, () => boss(run).act === 'salvo');
    expect(eventsOf(events, 'gatePassed')).toHaveLength(1);
    until(run, () => run.bombs.list.length > 0);
    expect(run.bombs.list).toHaveLength(2);
    smite(run);
    expect(boss(run).section).toBe(2);
    until(run, () => boss(run).act === 'overheat');
    expect(boss(run).exposed).toBe(true);
    smite(run);
    expect(run.bosses.fight!.phase).toBe('dying');
  });

  it('never marks all three lanes at once', () => {
    const run = meet('overlord', 1e6, { godMode: true });
    until(run, () => run.bosses.fight?.phase === 'fighting');
    smite(run);
    smite(run);
    until(run, () => boss(run).act === 'salvo');
    for (let i = 0; i < 1500; i++) {
      play(run, 1);
      expect(new Set(run.bombs.list.map((bomb) => bomb.toX)).size).toBeLessThan(3);
    }
    expect(OVERLORD.salvoGapMs).toBeGreaterThan(1350);
  });
});

describe('an elite in the middle of a run', () => {
  it('repairs the car, offers a power, then leaves some calm before the road goes on', () => {
    const mode: ModeConfig = {
      ...arena('plow', 300),
      lengthMs: 60_000,
      meetings: [
        { id: 'plow', atMs: 1000, health: 300, tempo: 1 },
        { id: 'fangs', atMs: 60_000, health: 300, tempo: 1 },
      ],
      stream: { fromMs: 0, everyMs: [[0, 5000]], firstCrateMs: 1e9, crateEveryMs: 1e9, crateDecks: [], decks: [{ fromMs: 0, patterns: ['headOn', 'charge'] }] },
    };
    const run = new Run({ mode, car: 'rustbucket', seed: 3, squad: 20 });
    run.car.damage(70);
    until(run, () => run.bosses.fight?.phase === 'fighting');
    const before = run.car.health;
    for (let i = 0; i < 5 && run.bosses.list.length > 0; i++) smite(run);
    until(run, () => run.cards !== null);
    expect(run.car.health).toBeCloseTo(before + 100 * BOSS_REPAIR);
    const calmFrom = run.timeMs;
    run.choose(0);
    until(run, () => [...run.packs.list, ...run.gates.list].some((body) => body.z < 150));
    expect(run.timeMs - calmFrom).toBeGreaterThan(4000);
    expect(run.timeMs - calmFrom).toBeLessThan(9000);
  });
});
