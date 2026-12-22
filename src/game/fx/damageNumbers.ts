import type Phaser from 'phaser';
import { ObjectPool } from '../../util/ObjectPool';

const FONT = 'system-ui, Segoe UI, sans-serif';
const DEPTH = 11;
const DURATION_MS = 560;
const DRIFT_Y = 36;
const JITTER_X = 6;

export type EnemyDamageNumberKind = 'gun' | 'power';

const COLORS: Record<EnemyDamageNumberKind, { fill: string; stroke: string }> = {
  gun: { fill: '#ff9933', stroke: '#2a1406' },
  power: { fill: '#ff3333', stroke: '#220808' },
};

/** Floating HP-lost text above enemies. One pool per colour, so reuse never restyles a text. */
export class DamageNumbers {
  private readonly pools: Record<EnemyDamageNumberKind, ObjectPool<Phaser.GameObjects.Text>>;

  constructor(private readonly scene: Phaser.Scene) {
    this.pools = { gun: this.makePool('gun'), power: this.makePool('power') };
  }

  /** Caller supplies world position (e.g. sprite center). */
  show(x: number, y: number, amount: number, kind: EnemyDamageNumberKind): void {
    if (amount <= 0 || !Number.isFinite(amount)) return;

    const pool = this.pools[kind];
    const lab = pool.acquire();
    lab
      .setText(String(Math.floor(amount)))
      // Cosmetic, so it stays off the run's seeded generator.
      .setPosition(x + (Math.random() * 2 - 1) * JITTER_X, y)
      .setAlpha(1)
      .setActive(true)
      .setVisible(true);

    this.scene.tweens.add({
      targets: lab,
      y: y - DRIFT_Y,
      alpha: 0,
      duration: DURATION_MS,
      ease: 'Cubic.eOut',
      onComplete: () => pool.release(lab),
    });
  }

  destroy(): void {
    this.pools.gun.destroyAll();
    this.pools.power.destroyAll();
  }

  private makePool(kind: EnemyDamageNumberKind): ObjectPool<Phaser.GameObjects.Text> {
    return new ObjectPool<Phaser.GameObjects.Text>({
      create: () =>
        this.scene.add
          .text(0, 0, '', {
            fontFamily: FONT,
            fontSize: '20px',
            fontStyle: 'bold',
            color: COLORS[kind].fill,
            stroke: COLORS[kind].stroke,
            strokeThickness: 4,
          })
          .setOrigin(0.5, 0.5)
          .setDepth(DEPTH),
      onRelease: (lab) => {
        this.scene.tweens.killTweensOf(lab);
        lab.setActive(false).setVisible(false);
      },
      destroy: (lab) => {
        this.scene.tweens.killTweensOf(lab);
        lab.destroy();
      },
    });
  }
}
