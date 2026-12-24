import type Phaser from 'phaser';
import type { ObjectPool } from '../../util/ObjectPool';
import type { Bullet, Shooter } from '../../sim/run/Guns';
import { ART_SCALE, type RunFrame } from '../art/sheets';
import type { Effects } from './Effects';
import { DEPTH } from '../art/palette';
import { lerp, type Projection } from './Projection';
import { addArt, hiddenPool, showFrame, type Sprite } from '../art/sprites';

const SQUAD_SHOT: RunFrame = 'shotSquad';
const HELPER_SHOT: RunFrame = 'shotPellet';
const CRIT_SIZE = 1.6;
/** A rocket leaves a puff about this often. */
const PUFF_EVERY_MS = 75;

/** Bullets of one kind look alike, so sprite number i simply shows bullet number i. */
export class BulletViews {
  private readonly pool: ObjectPool<Sprite>;
  private readonly shown: Sprite[] = [];
  private readonly frames: Record<Shooter, RunFrame>;

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly effects: Effects,
    carShot: RunFrame,
  ) {
    this.frames = { car: carShot, squad: SQUAD_SHOT, turret: HELPER_SHOT, drone: HELPER_SHOT };
    this.pool = hiddenPool(() => addArt(scene, SQUAD_SHOT, DEPTH.bullets));
  }

  /** `carSize` makes the car's own shots bigger as they hit harder; `strayOf` says how far a soldier's shot starts from its path. */
  update(bullets: readonly Bullet[], dtMs: number, alpha: number, carSize: number, strayOf: (soldier: number, z: number) => number): void {
    const { projection } = this;
    while (this.shown.length < bullets.length) this.shown.push(this.pool.acquire().setVisible(true));
    while (this.shown.length > bullets.length) this.pool.release(this.shown.pop()!);
    bullets.forEach((bullet, i) => {
      const z = lerp(bullet.prevZ, bullet.z, alpha);
      const stray = bullet.soldier < 0 ? 0 : strayOf(bullet.soldier, z);
      const x = projection.x(lerp(bullet.prevX, bullet.x, alpha) + stray, z);
      const y = projection.y(z);
      const size = bullet.shooter === 'car' ? carSize * (bullet.crit ? CRIT_SIZE : 1) : 1;
      showFrame(this.shown[i]!, this.frames[bullet.shooter])
        .setPosition(x, y)
        .setRotation(Math.atan2(bullet.vx, bullet.speed * projection.lengthScale))
        .setScale(projection.scale(z) * ART_SCALE * size);
      if (bullet.splash > 0 && Math.random() * PUFF_EVERY_MS < dtMs) this.effects.smoke(x, y + 20, 0.42, 60);
    });
  }
}
