import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RANGER_CHARACTER, STARTER_CHARACTER } from '../../src/game/characters/definitions';
import { getEnemy } from '../../src/game/enemies/definitions';
import { ENEMY_KILLED_EVENT, EnemyManager } from '../../src/game/enemies/EnemyManager';
import { DamageNumbers } from '../../src/game/fx/damageNumbers';
import { getPowerStatsAtLevel } from '../../src/game/powers/definitions';
import { PowerRuntime } from '../../src/game/powers/PowerRuntime';
import { PLAYER_HIT_INVULN_MS, PlayerState } from '../../src/game/run/PlayerState';
import { ProjectileManager } from '../../src/game/weapons/projectiles';
import { Rng } from '../../src/sim/rng';
import { RunClock } from '../../src/sim/RunClock';
import { FakeScene } from '../helpers/fakePhaser';

vi.mock('phaser', async () => (await import('../helpers/fakePhaser')).phaserModule);

const HERO = { x: 360, y: 1256 };
const SKIN = { width: 6, height: 14, color: 0xffcc33 };

function setup(seed = 1) {
  const scene = new FakeScene();
  const run = { clock: new RunClock(), rng: new Rng(seed) };
  const numbers = new DamageNumbers(scene.asScene());
  const enemies = new EnemyManager(scene.asScene(), run, numbers);
  const powers = new PowerRuntime(scene.asScene(), run, enemies, numbers);
  const projectiles = new ProjectileManager(scene.asScene());
  /** Adds a walker at a fixed spot with a chosen amount of health. */
  const place = (x: number, y: number, hp: number) => {
    enemies.spawnEnemy(getEnemy('walker_basic'));
    const e = enemies.getActive().at(-1)!;
    e.sprite.setPosition(x, y);
    e.hp = hp;
    return e;
  };
  const updateEnemies = (ms: number): void =>
    enemies.update(ms, { spawnEnemyId: null, playerX: HERO.x, playerY: HERO.y });
  return { scene, run, enemies, powers, projectiles, place, updateEnemies };
}

let t: ReturnType<typeof setup>;
beforeEach(() => {
  t = setup();
});

describe('aura damage', () => {
  it('hits every enemy in range exactly once even when some die', () => {
    const { damagePerTick, tickIntervalMs } = getPowerStatsAtLevel('damage_aura', 1).stats;
    t.powers.incrementPower('damage_aura');
    t.place(HERO.x, HERO.y, 1);
    const b = t.place(HERO.x + 5, HERO.y, 1000);
    t.place(HERO.x - 5, HERO.y, 1);
    const d = t.place(HERO.x + 8, HERO.y, 1000);
    const far = t.place(HERO.x, 200, 1000);

    t.powers.update(tickIntervalMs, HERO.x, HERO.y);

    expect(t.enemies.getActive()).toEqual([b, d, far]);
    expect([b.hp, d.hp, far.hp]).toEqual([1000 - damagePerTick, 1000 - damagePerTick, 1000]);
  });
});

describe('hit flash', () => {
  it('returns to the enemy colour after overlapping hits', () => {
    const e = t.place(100, 100, 1000);
    const original = e.sprite.fillColor;
    t.enemies.flashHit(e);
    expect(e.sprite.fillColor).toBe(0xffffff);
    t.run.clock.advance(50);
    t.updateEnemies(50);
    t.enemies.flashHit(e);
    t.run.clock.advance(50);
    t.updateEnemies(50);
    expect(e.sprite.fillColor).toBe(0xffffff);
    t.run.clock.advance(50);
    t.updateEnemies(50);
    expect(e.sprite.fillColor).toBe(original);
  });
});

describe('timers follow the run clock', () => {
  it('a slow lasts its full play time, however long the game was paused', () => {
    const { slowDurationMs, slowMoveMult } = getPowerStatsAtLevel('time_stone', 1).stats;
    const e = t.place(360, 100, 1000);
    t.powers.incrementPower('time_stone');
    t.powers.update(16, HERO.x, HERO.y);
    const speed = (): number => {
      const y = e.sprite.y;
      t.updateEnemies(100);
      return (e.sprite.y - y) * 10;
    };
    t.run.clock.advance(slowDurationMs - 1);
    expect(speed()).toBeCloseTo(e.def.moveSpeed * slowMoveMult);
    t.run.clock.advance(1);
    expect(speed()).toBeCloseTo(e.def.moveSpeed);
  });

  it('the beam lock only ends as play time passes', () => {
    const { windupMs, beamMs } = getPowerStatsAtLevel('kamahaha_wave', 1).stats;
    t.powers.incrementPower('kamahaha_wave');
    const tick = (ms: number): void => {
      t.run.clock.advance(ms);
      t.powers.update(ms, HERO.x, HERO.y);
    };
    tick(16);
    tick(windupMs);
    expect(t.powers.isKamahahaMovementLocked()).toBe(true);
    tick(beamMs - 1);
    expect(t.powers.isKamahahaMovementLocked()).toBe(true);
    tick(1);
    expect(t.powers.isKamahahaMovementLocked()).toBe(false);
  });

  it('invulnerability and regen hold while the clock stands still', () => {
    const clock = new RunClock();
    const player = new PlayerState(STARTER_CHARACTER, clock);
    player.takeHit(50);
    expect(player.hp).toBe(60);
    expect(player.isInvulnerable).toBe(true);
    clock.advance(PLAYER_HIT_INVULN_MS - 1);
    expect(player.isInvulnerable).toBe(true);
    clock.advance(1);
    expect(player.isInvulnerable).toBe(false);

    player.startRegen(2000, 5);
    clock.advance(1000);
    player.updateRegen(1000);
    expect(player.hp).toBeCloseTo(65);
    clock.advance(1000);
    player.updateRegen(1000);
    expect(player.hp).toBeCloseTo(65);
  });
});

describe('PlayerState', () => {
  it('god mode takes no damage but still gets the grace period', () => {
    const player = new PlayerState(RANGER_CHARACTER, new RunClock(), true);
    player.takeHit(9999);
    expect(player.hp).toBe(RANGER_CHARACTER.maxHealth);
    expect(player.isInvulnerable).toBe(true);
  });

  it('armor gates still help a hero without base armor', () => {
    const player = new PlayerState({ ...STARTER_CHARACTER, defense: 0 }, new RunClock());
    player.addArmorPercent(5);
    expect(player.armor).toBe(5);
  });
});

describe('pooled bullets', () => {
  const spawn = (pierce: number, damage = 10): void =>
    t.projectiles.spawn(360, 500, 0, -100, SKIN, damage, 5000, pierce);

  it('pierce hits each enemy once, and a reused bullet starts clean', () => {
    const a = t.place(360, 500, 1000);
    spawn(2);
    t.enemies.tryDamageFromBullets(t.projectiles);
    t.enemies.tryDamageFromBullets(t.projectiles);
    expect(a.hp).toBe(990);
    expect(t.projectiles.getBullets()).toHaveLength(1);

    const b = t.place(360, 500, 1000);
    t.enemies.tryDamageFromBullets(t.projectiles);
    expect(b.hp).toBe(990);
    expect(t.projectiles.getBullets()).toHaveLength(0);

    const objectsBefore = t.scene.created.length;
    spawn(1, 7);
    expect(t.scene.created).toHaveLength(objectsBefore);
    const [bullet] = t.projectiles.getBullets();
    expect(bullet).toMatchObject({ damage: 7, travelledPx: 0, pierceRemaining: 1 });
    expect(bullet!.alreadyHit.size).toBe(0);
    expect(bullet!.sprite).toMatchObject({ visible: true, active: true, y: 500, isStroked: false });
    t.enemies.tryDamageFromBullets(t.projectiles);
    expect(a.hp + b.hp).toBe(1973);
  });

  it('range is measured afresh after reuse', () => {
    t.projectiles.spawn(360, 500, 0, -100, SKIN, 1, 50, 1);
    t.projectiles.update(0.6);
    expect(t.projectiles.getBullets()).toHaveLength(0);
    t.projectiles.spawn(360, 500, 0, -100, SKIN, 1, 50, 1);
    t.projectiles.update(0.4);
    expect(t.projectiles.getBullets()).toHaveLength(1);
  });
});

describe('pooled damage numbers', () => {
  it('reuse resets alpha, position, text and visibility', () => {
    const scene = new FakeScene();
    const numbers = new DamageNumbers(scene.asScene());
    numbers.show(100, 100, 14, 'gun');
    const label = scene.created[0]!;
    Object.assign(label, { alpha: 0, y: 64 });
    scene.tweens.running[0]!.onComplete!();
    expect(label.visible).toBe(false);
    expect(scene.tweens.running).toHaveLength(0);

    numbers.show(200, 300, 27.9, 'gun');
    expect(scene.created).toHaveLength(1);
    expect(label).toMatchObject({ alpha: 1, y: 300, text: '27', visible: true });
    expect(scene.tweens.running).toHaveLength(1);
  });
});

describe('seeded runs', () => {
  it('the same seed spawns the same enemies and drafts', () => {
    const play = (seed: number): unknown => {
      const run = setup(seed);
      const kills = vi.fn();
      run.scene.events.on(ENEMY_KILLED_EVENT, kills);
      run.powers.incrementPower('lightning');
      for (let i = 0; i < 60 * 30; i++) {
        run.run.clock.advance(1000 / 60);
        run.enemies.update(1000 / 60, {
          spawnEnemyId: 'sidewinder',
          playerX: HERO.x,
          playerY: HERO.y,
        });
        run.powers.update(1000 / 60, HERO.x, HERO.y);
      }
      return [
        run.enemies.getActive().map((e) => [e.sprite.x, e.sprite.y, e.hp]),
        kills.mock.calls,
        run.powers.sampleDraftOptions(3),
      ];
    };
    expect(play(5)).toEqual(play(5));
    expect(play(5)).not.toEqual(play(6));
  });
});
