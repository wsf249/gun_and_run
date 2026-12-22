import Phaser from 'phaser';
import {
  ENEMY_CHASE_LATERAL_SPEED,
  ENEMY_ONSCREEN_BOTTOM_MARGIN,
  GAME_WIDTH,
  ROAD_TOP_Y,
  enemyChaseThresholdY,
  enemyPerspectiveScale,
  gameHeight,
  roadHalfWidthAlongPerspective,
} from '../constants';
import { applyFlatArmor } from '../combat/damage';
import type { DamageNumbers } from '../fx/damageNumbers';
import type { RunContext } from '../run/RunContext';
import type { ProjectileManager } from '../weapons/projectiles';
import type { EnemyDefinition, EnemyId } from './types';
import { getEnemy } from './definitions';

export const ENEMY_KILLED_EVENT = 'enemy-killed' as const;

export const BOSS_DEFEATED_EVENT = 'boss-defeated' as const;

export interface EnemyKilledPayload {
  readonly enemyId: EnemyId;
  readonly worldX: number;
  readonly worldY: number;
  readonly reason: 'bullet' | 'power';
  readonly isBoss: boolean;
}

export interface BossDefeatedPayload {
  readonly bossMinuteIndex: 1 | 2 | 3 | 4 | 5;
}

export interface EnemyUpdateOpts {
  /** When null, trash spawning is paused (boss fight). */
  readonly spawnEnemyId: EnemyId | null;
  /**
   * Trash spawn rate vs wave-1 baseline: interval rolls are divided by this value.
   * Omit or pass 1 for legacy pacing.
   */
  readonly trashSpawnFrequencyMult?: number;
  readonly playerX: number;
  readonly playerY: number;
}

export interface ActiveEnemyInstance {
  readonly def: EnemyDefinition;
  readonly sprite: Phaser.GameObjects.Rectangle;
  hp: number;
  /** -1..1 across road half-width at spawn; updated after jumper lane shifts. */
  lateralT: number;
  jumpCooldownUntilMs: number;
  readonly bossMinuteIndex: 1 | 2 | 3 | 4 | 5 | null;
  /** Random phase for `lateralWeave*` defs; unused otherwise. */
  weavePhase0: number;
  /** Time stone: run-clock time until which this enemy uses `slowMoveMult` on movement. */
  slowUntilMs: number;
  /** 1 = no slow; set with pulse from Time stone. */
  slowMoveMult: number;
  /** White hit flash ends at this run-clock time; 0 = not flashing. */
  flashUntilMs: number;
}

const JUMP_COOLDOWN_MS = 520;
const JUMP_LANE_FRACTION = 0.38;

const HIT_FLASH_MS = 90;
const HIT_FLASH_COLOR = 0xffffff;

export class EnemyManager {
  private readonly active: ActiveEnemyInstance[] = [];
  private spawnAccumMs = 0;
  private nextSpawnMs = 1100;
  /** Multiplies bullet damage dealt to bosses after armor (meta). */
  private bossOutgoingDamageMult = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly run: RunContext,
    private readonly damageNumbers: DamageNumbers,
  ) {
    this.rollNextSpawnInterval(1);
  }

  setBossOutgoingDamageMult(mult: number): void {
    this.bossOutgoingDamageMult = Math.max(1, mult);
  }

  private rollNextSpawnInterval(trashSpawnFrequencyMult: number): void {
    const mult = Math.max(0.2, trashSpawnFrequencyMult);
    const baseMs = this.run.rng.float(0.72, 1.35) * 1000;
    this.nextSpawnMs = baseMs / mult;
    this.spawnAccumMs = 0;
  }

  spawnEnemy(def: EnemyDefinition): void {
    const spawnY = ROAD_TOP_Y - this.run.rng.float(56, 168);
    const cx = GAME_WIDTH / 2;
    const halfRoad = roadHalfWidthAlongPerspective(spawnY);
    const pad = 36;
    const maxOffset = Math.max(16, halfRoad - pad);
    const x = cx + this.run.rng.float(-maxOffset, maxOffset);
    const lateralT =
      halfRoad > 1e-3 ? Phaser.Math.Clamp((x - cx) / halfRoad, -1, 1) : 0;

    const sprite = this.scene.add.rectangle(
      x,
      spawnY,
      def.visual.width,
      def.visual.height,
      def.visual.color,
    );
    if (def.visual.strokeColor !== undefined) {
      sprite.setStrokeStyle(2, def.visual.strokeColor, def.visual.strokeAlpha ?? 1);
    }
    sprite.setDepth(8);
    sprite.setScale(enemyPerspectiveScale(spawnY));

    const bossMinuteIndex = def.bossMinuteIndex ?? null;

    this.active.push({
      def,
      sprite,
      hp: def.maxHealth,
      lateralT,
      jumpCooldownUntilMs: 0,
      bossMinuteIndex,
      weavePhase0: this.defHasWeave(def)
        ? this.run.rng.float(0, Math.PI * 2)
        : 0,
      slowUntilMs: 0,
      slowMoveMult: 1,
      flashUntilMs: 0,
    });
  }

  hasLivingBoss(): boolean {
    return this.active.some((e) => e.bossMinuteIndex !== null);
  }

  getActive(): ReadonlyArray<ActiveEnemyInstance> {
    return this.active;
  }

  update(deltaMs: number, opts: EnemyUpdateOpts): void {
    const dt = deltaMs / 1000;
    const chaseY = enemyChaseThresholdY();

    if (opts.spawnEnemyId !== null) {
      const freqMult = opts.trashSpawnFrequencyMult ?? 1;
      this.spawnAccumMs += deltaMs;
      if (this.spawnAccumMs >= this.nextSpawnMs) {
        this.spawnEnemy(getEnemy(opts.spawnEnemyId));
        this.rollNextSpawnInterval(freqMult);
      }
    }

    const nowMs = this.run.clock.nowMs;

    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i]!;
      if (e.flashUntilMs > 0 && nowMs >= e.flashUntilMs) {
        e.flashUntilMs = 0;
        e.sprite.setFillStyle(e.def.visual.color);
      }
      const y = e.sprite.y;
      const slowM = nowMs < e.slowUntilMs ? e.slowMoveMult : 1;

      if (y < chaseY) {
        e.sprite.y += e.def.moveSpeed * slowM * dt;
        const cx = GAME_WIDTH / 2;
        const half = roadHalfWidthAlongPerspective(e.sprite.y);
        const pad = 22;
        let targetX = cx + e.lateralT * half;
        if (this.defHasWeave(e.def)) {
          const hz = e.def.lateralWeaveHz ?? 0;
          const ampT = e.def.lateralWeaveAmplitudeT ?? 0;
          const tSec = nowMs / 1000;
          targetX += Math.sin(e.weavePhase0 + Math.PI * 2 * hz * tSec) * ampT * half;
        }
        e.sprite.x = Phaser.Math.Clamp(targetX, cx - half + pad, cx + half - pad);
      } else {
        const maxStep = e.def.moveSpeed * slowM * dt;
        const toPx = opts.playerX - e.sprite.x;
        const maxStepX = ENEMY_CHASE_LATERAL_SPEED * slowM * dt;
        e.sprite.x += Phaser.Math.Clamp(toPx, -maxStepX, maxStepX);

        const rowGap = opts.playerY - e.sprite.y;
        e.sprite.y += Phaser.Math.Clamp(rowGap, -maxStep, maxStep);

        const maxY = gameHeight() - ENEMY_ONSCREEN_BOTTOM_MARGIN;
        e.sprite.y = Phaser.Math.Clamp(e.sprite.y, chaseY, maxY);

        const half = roadHalfWidthAlongPerspective(e.sprite.y);
        const pad = 22;
        e.sprite.x = Phaser.Math.Clamp(
          e.sprite.x,
          GAME_WIDTH / 2 - half + pad,
          GAME_WIDTH / 2 + half - pad,
        );
      }

      e.sprite.setScale(enemyPerspectiveScale(e.sprite.y));
      const chaseYAfter = enemyChaseThresholdY();
      if (!(this.defHasWeave(e.def) && e.sprite.y < chaseYAfter)) {
        this.syncLateralTFromSprite(e);
      }
    }
  }

  private defHasWeave(def: EnemyDefinition): boolean {
    const hz = def.lateralWeaveHz;
    const amp = def.lateralWeaveAmplitudeT;
    return hz != null && amp != null && hz > 0 && amp > 0;
  }

  private syncLateralTFromSprite(e: ActiveEnemyInstance): void {
    const cx = GAME_WIDTH / 2;
    const half = roadHalfWidthAlongPerspective(e.sprite.y);
    if (half > 1e-3) {
      e.lateralT = Phaser.Math.Clamp((e.sprite.x - cx) / half, -1, 1);
    }
  }

  /** Restores from the definition, never from the current colour, so overlapping flashes can't stick. */
  flashHit(e: ActiveEnemyInstance): void {
    e.flashUntilMs = this.run.clock.nowMs + HIT_FLASH_MS;
    e.sprite.setFillStyle(HIT_FLASH_COLOR);
  }

  killEnemyAt(index: number, reason: EnemyKilledPayload['reason']): void {
    const e = this.active[index];
    if (e === undefined) return;
    const isBoss = e.bossMinuteIndex !== null;
    const payload: EnemyKilledPayload = {
      enemyId: e.def.id,
      worldX: e.sprite.x,
      worldY: e.sprite.y,
      reason,
      isBoss,
    };
    this.scene.events.emit(ENEMY_KILLED_EVENT, payload);
    if (isBoss && e.bossMinuteIndex !== null) {
      this.scene.events.emit(BOSS_DEFEATED_EVENT, {
        bossMinuteIndex: e.bossMinuteIndex,
      } satisfies BossDefeatedPayload);
    }
    e.sprite.destroy();
    this.active.splice(index, 1);
  }

  /**
   * Bullet–enemy resolution: each bullet damages at most one new enemy per frame.
   */
  tryDamageFromBullets(projectiles: ProjectileManager): void {
    const bullets = projectiles.getBullets();
    const now = this.run.clock.nowMs;
    for (let i = bullets.length - 1; i >= 0; i--) {
      const bullet = bullets[i]!;
      const bb = bullet.sprite.getBounds();
      for (let j = this.active.length - 1; j >= 0; j--) {
        const e = this.active[j]!;
        if (bullet.alreadyHit.has(e) || !Phaser.Geom.Rectangle.Overlaps(bb, e.sprite.getBounds())) {
          continue;
        }

        const dealt = applyFlatArmor(bullet.damage, e.def.defense);
        const hpLoss =
          e.bossMinuteIndex !== null
            ? Math.max(1, Math.floor(dealt * this.bossOutgoingDamageMult))
            : dealt;
        e.hp -= hpLoss;
        this.damageNumbers.show(e.sprite.x, e.sprite.y - e.sprite.height * 0.25, hpLoss, 'gun');
        projectiles.registerHit(i, e);

        if (hpLoss > 0 && this.defHasJumper(e.def) && now >= e.jumpCooldownUntilMs) {
          this.tryJumperLaneShift(e, now);
        }

        if (e.hp <= 0) {
          this.killEnemyAt(j, 'bullet');
        }
        break;
      }
    }
  }

  private defHasJumper(def: EnemyDefinition): boolean {
    return def.tags?.includes('jumper') ?? false;
  }

  private tryJumperLaneShift(e: ActiveEnemyInstance, now: number): void {
    const cx = GAME_WIDTH / 2;
    const half = roadHalfWidthAlongPerspective(e.sprite.y);
    const pad = 22;
    if (half <= pad + 4) return;

    const dir = this.run.rng.chance(0.5) ? -1 : 1;
    const step = half * JUMP_LANE_FRACTION * dir;
    e.sprite.x = Phaser.Math.Clamp(e.sprite.x + step, cx - half + pad, cx + half - pad);
    e.jumpCooldownUntilMs = now + JUMP_COOLDOWN_MS;
    this.syncLateralTFromSprite(e);
  }

  destroy(): void {
    for (const e of this.active) {
      e.sprite.destroy();
    }
    this.active.length = 0;
  }
}
