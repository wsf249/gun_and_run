import type Phaser from 'phaser';
import { MAX_POWER_LEVEL, type PowerId } from '../../sim/content/powers';
import type { Run } from '../../sim/run/Run';
import { COLORS, DEPTH } from '../art/palette';
import { ART_SCALE } from '../art/sheets';
import { addArt, addFill, type Sprite } from '../art/sprites';

const TOP = 148;
const STEP = 84;
const RING = 27;
const RING_WIDTH = 5;
const RING_STEPS = 40;

interface Icon {
  readonly box: Phaser.GameObjects.Container;
  readonly ring: Phaser.GameObjects.Graphics;
  readonly pips: readonly Sprite[];
  shownStep: number;
  shownLevel: number;
}

/** The powers of this run, each with a ring that fills as it gets ready and a dot per level. */
export class PowerIcons {
  private readonly icons: Icon[] = [];
  private x = 0;
  private top = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly run: Run,
  ) {}

  /** Down one shoulder of the road, where nothing drives. */
  place(x: number, safeTop: number): void {
    this.x = x;
    this.top = safeTop;
    this.icons.forEach(({ box }, i) => box.setPosition(x, this.yOf(i)));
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

  private yOf(index: number): number {
    return this.top + TOP + index * STEP;
  }

  private create(index: number, id: PowerId): Icon {
    const { scene } = this;
    const ring = scene.add.graphics();
    const picture = addArt(scene, `power_${id}`, 0).setScale(ART_SCALE * 0.62);
    const back = addFill(scene, COLORS.ink, 0).setPosition(0, RING + 11).setDisplaySize(43, 13);
    const pips = Array.from({ length: MAX_POWER_LEVEL }, (_, n) =>
      addFill(scene, COLORS.ink, 0).setPosition((n - 1) * 13, RING + 11).setDisplaySize(9, 7),
    );
    const box = scene.add.container(this.x, this.yOf(index), [ring, picture, back, ...pips]).setDepth(DEPTH.hud).setScrollFactor(0, 0, true);
    return { box, ring, pips, shownStep: -1, shownLevel: 0 };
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
