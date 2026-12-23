import type Phaser from 'phaser';
import type { ObjectPool } from '../../util/ObjectPool';
import type { Bullet } from '../../sim/run/Guns';
import { ART_SCALE, type RunFrame } from './art';
import { DEPTH } from './palette';
import { lerp, type Projection } from './Projection';
import { addArt, hiddenPool, type Sprite } from './sprites';

/** Bullets look alike, so sprite number i simply shows bullet number i. */
export class BulletViews {
  private readonly pool: ObjectPool<Sprite>;
  private readonly shown: Sprite[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly projection: Projection,
    private readonly carShot: RunFrame,
  ) {
    this.pool = hiddenPool(() => addArt(scene, 'shotSquad', DEPTH.bullets));
  }

  update(bullets: readonly Bullet[], alpha: number): void {
    while (this.shown.length < bullets.length) this.shown.push(this.pool.acquire().setVisible(true));
    while (this.shown.length > bullets.length) this.pool.release(this.shown.pop()!);
    bullets.forEach((bullet, i) => {
      const z = lerp(bullet.prevZ, bullet.z, alpha);
      this.shown[i]!
        .setFrame(bullet.source === 'car' ? this.carShot : 'shotSquad', false, false)
        .setPosition(this.projection.x(bullet.x, z), this.projection.y(z))
        .setScale(this.projection.scale(z) * ART_SCALE);
    });
  }
}
