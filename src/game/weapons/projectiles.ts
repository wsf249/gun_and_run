import type Phaser from 'phaser';
import { ObjectPool } from '../../util/ObjectPool';
import { GAME_WIDTH, ROAD_TOP_Y, gameHeight } from '../constants';
import type { ProjectileSkin } from './types';

const DESPAWN_MARGIN_TOP = 100;
const DESPAWN_MARGIN_SIDE = 80;
const DESPAWN_MARGIN_BOTTOM = 120;

const BULLET_DEPTH = 15;

export interface Bullet {
  readonly sprite: Phaser.GameObjects.Rectangle;
  vx: number;
  vy: number;
  damage: number;
  travelledPx: number;
  maxRangePx: number;
  pierceRemaining: number;
  /** Enemies and chests this bullet already hit, so piercing never hits one twice. */
  readonly alreadyHit: Set<object>;
}

/** Velocity-based bullets (world px/s) in a flat array, drawn with pooled rectangles. */
export class ProjectileManager {
  private readonly bullets: Bullet[] = [];
  private readonly pool: ObjectPool<Bullet>;

  constructor(scene: Phaser.Scene) {
    this.pool = new ObjectPool<Bullet>({
      create: () => ({
        sprite: scene.add.rectangle(0, 0, 1, 1).setDepth(BULLET_DEPTH),
        vx: 0,
        vy: 0,
        damage: 0,
        travelledPx: 0,
        maxRangePx: 0,
        pierceRemaining: 0,
        alreadyHit: new Set(),
      }),
      onRelease: (b) => {
        b.sprite.setActive(false).setVisible(false);
        b.alreadyHit.clear();
      },
      destroy: (b) => b.sprite.destroy(),
    });
  }

  /**
   * @param vx - horizontal velocity (px/s)
   * @param vy - vertical velocity (px/s, negative = up)
   */
  spawn(
    worldX: number,
    worldY: number,
    vx: number,
    vy: number,
    skin: ProjectileSkin,
    damage: number,
    maxRangePx: number,
    pierceRemaining: number,
  ): void {
    const b = this.pool.acquire();
    b.sprite
      .setSize(skin.width, skin.height)
      .setFillStyle(skin.color, 1)
      .setPosition(worldX, worldY)
      .setRotation(Math.atan2(vy, vx) + Math.PI / 2)
      .setAlpha(1)
      .setScale(1)
      .setActive(true)
      .setVisible(true);
    if (skin.strokeColor !== undefined) {
      b.sprite.setStrokeStyle(1, skin.strokeColor, skin.strokeAlpha ?? 1);
    } else {
      b.sprite.setStrokeStyle();
    }
    b.vx = vx;
    b.vy = vy;
    b.damage = damage;
    b.travelledPx = 0;
    b.maxRangePx = maxRangePx;
    b.pierceRemaining = pierceRemaining;
    b.alreadyHit.clear();
    this.bullets.push(b);
  }

  getBullets(): readonly Bullet[] {
    return this.bullets;
  }

  /** Records a hit and removes the bullet once its pierce is used up. */
  registerHit(index: number, target: object): void {
    const b = this.bullets[index];
    if (b === undefined) return;
    b.alreadyHit.add(target);
    b.pierceRemaining -= 1;
    if (b.pierceRemaining <= 0) {
      this.removeBulletAt(index);
    }
  }

  private removeBulletAt(index: number): void {
    const [b] = this.bullets.splice(index, 1);
    if (b !== undefined) this.pool.release(b);
  }

  update(deltaSeconds: number): void {
    const top = ROAD_TOP_Y - DESPAWN_MARGIN_TOP;
    const bottom = gameHeight() + DESPAWN_MARGIN_BOTTOM;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]!;
      const s = b.sprite;
      const dx = b.vx * deltaSeconds;
      const dy = b.vy * deltaSeconds;
      s.x += dx;
      s.y += dy;
      b.travelledPx += Math.hypot(dx, dy);

      if (
        b.travelledPx >= b.maxRangePx ||
        s.y < top ||
        s.y > bottom ||
        s.x < -DESPAWN_MARGIN_SIDE ||
        s.x > GAME_WIDTH + DESPAWN_MARGIN_SIDE
      ) {
        this.removeBulletAt(i);
      }
    }
  }

  destroy(): void {
    this.bullets.length = 0;
    this.pool.destroyAll();
  }
}
