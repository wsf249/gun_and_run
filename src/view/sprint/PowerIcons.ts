import type Phaser from 'phaser';
import { MAX_POWER_LEVEL, type PowerId } from '../../sim/content/powers';
import type { Run } from '../../sim/run/Run';
import { ART_SCALE } from './art';
import { COLORS, DEPTH } from './palette';
import { addArt, addFill, type Sprite } from './sprites';

/** Down the left shoulder, where nothing drives. */
const X = 38;
const TOP = 118;
const STEP = 82;
const RING = 27;
const RING_WIDTH = 5;
const RING_STEPS = 40;

interface Icon {
  readonly ring: Phaser.GameObjects.Graphics;
  readonly pips: readonly Sprite[];
  readonly parts: readonly (Phaser.GameObjects.Graphics | Sprite)[];
  shownStep: number;
  shownLevel: number;
}

/** The powers of this run, each with a ring that fills as it gets ready and a dot per level. */
export class PowerIcons {
  private readonly icons: Icon[] = [];
  private top = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly run: Run,
  ) {}

  setTop(safeTop: number): void {
    const moved = safeTop - this.top;
    this.top = safeTop;
    for (const { parts } of this.icons) for (const part of parts) part.y += moved;
  }

  update(): void {
    this.run.powers.owned.forEach((id, i) => {
      const icon = (this.icons[i] ??= this.create(i, id));
      const level = this.run.powers.level(id);
      if (level !== icon.shownLevel) {
        icon.shownLevel = level;
        icon.pips.forEach((pip, n) => pip.setTint(n < level ? COLORS.powerLight : COLORS.ink));
      }
      const step = Math.round(this.run.effects.chargeOf(id) * RING_STEPS);
      if (step === icon.shownStep) return;
      icon.shownStep = step;
      this.drawRing(icon.ring, step / RING_STEPS);
    });
  }

  private create(index: number, id: PowerId): Icon {
    const y = this.top + TOP + index * STEP;
    const { scene } = this;
    const ring = scene.add.graphics({ x: X, y }).setDepth(DEPTH.hud).setScrollFactor(0);
    const picture = addArt(scene, `power_${id}`, DEPTH.hud + 0.1).setPosition(X, y).setScale(ART_SCALE * 0.62).setScrollFactor(0);
    const back = addFill(scene, COLORS.ink, DEPTH.hud).setPosition(X, y + RING + 11).setDisplaySize(43, 13).setScrollFactor(0);
    const pips = Array.from({ length: MAX_POWER_LEVEL }, (_, n) =>
      addFill(scene, COLORS.ink, DEPTH.hud + 0.2).setPosition(X + (n - 1) * 13, y + RING + 11).setDisplaySize(9, 7).setScrollFactor(0),
    );
    return { ring, pips, parts: [ring, picture, back, ...pips], shownStep: -1, shownLevel: 0 };
  }

  private drawRing(ring: Phaser.GameObjects.Graphics, share: number): void {
    ring.clear();
    ring.fillStyle(COLORS.ink, 0.72).fillCircle(0, 0, RING + 4);
    if (share <= 0) return;
    ring.lineStyle(RING_WIDTH, share >= 1 ? COLORS.power : COLORS.powerLight, 1);
    ring.beginPath();
    ring.arc(0, 0, RING, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share);
    ring.strokePath();
  }
}
