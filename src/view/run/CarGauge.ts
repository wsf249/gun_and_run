import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import type { Run } from '../../sim/run/Run';
import { ART_SCALE } from '../art/sheets';
import { COLORS, DEPTH } from '../art/palette';
import { addArt, type Sprite } from '../art/sprites';

/** Behind the car, clear of its wheels and the count. */
const RADIUS = 92;
/** How far the arc reaches to either side of straight back. */
const HALF_ARC = 0.92;
const SPIN_PIPS = 9;
/** Each of the Nomad's cells stands for this many. */
const PER_CELL = 10;
const EMPTY = 0x3b4550;
/** An ink band under the lights, so they stand out from the squad they lie across. */
const BAND_SCALE = 1.55;
const POP_MS = 240;

/**
 * The car's special rule as an arc of lights behind it: close calls, spin, or loaded cells. All of
 * them flash once it is full.
 */
export class CarGauge {
  private readonly lights: readonly Sprite[];
  private readonly band: readonly Sprite[];
  private readonly cells: boolean;
  private readonly baseScale: number;
  private lit = 0;
  private popMs = 0;

  constructor(scene: Phaser.Scene, run: Run) {
    this.cells = !run.squad.onFoot;
    const { kind } = run.car.definition.rule;
    const count = kind === 'none' ? 0 : this.cells ? Math.ceil(run.squad.cap / PER_CELL) : run.rule.steps || SPIN_PIPS;
    this.baseScale = ART_SCALE * (count > 7 ? 0.84 : 1.25);
    this.band = Array.from({ length: this.cells ? 0 : count }, () =>
      addArt(scene, 'gaugePip', DEPTH.labels - 0.6).setTint(COLORS.ink).setScale(this.baseScale * BAND_SCALE),
    );
    this.lights = Array.from({ length: count }, () =>
      addArt(scene, this.cells ? 'cell' : 'gaugePip', this.cells ? DEPTH.car - 0.5 : DEPTH.labels - 0.5),
    );
  }

  update(dtMs: number, timeMs: number, x: number, y: number, run: Run): void {
    const count = this.lights.length;
    if (count === 0) return;
    const level = this.cells ? run.squad.count / (PER_CELL * count) : run.rule.level;
    const filled = level * count;
    if (Math.floor(filled) > Math.floor(this.lit)) this.popMs = POP_MS;
    this.lit = filled;
    this.popMs = Math.max(0, this.popMs - dtMs);
    const full = level >= 0.995;
    const flash = full && (!getSettings().flashes || Math.sin(timeMs * 0.02) > 0.2);
    this.lights.forEach((light, i) => {
      const angle = ((i / (count - 1)) * 2 - 1) * HALF_ARC;
      const fill = Math.max(0, Math.min(1, filled - i));
      const newest = i === Math.ceil(filled) - 1;
      const pop = newest ? 1 + 0.5 * (this.popMs / POP_MS) : 1;
      const place = [x + Math.sin(angle) * RADIUS, y + Math.cos(angle) * RADIUS * 0.9] as const;
      this.band[i]?.setPosition(...place).setRotation(-angle);
      light
        .setPosition(...place)
        .setRotation(-angle)
        .setScale(this.baseScale * (this.cells ? 0.66 : 1) * pop)
        .setTint(this.cells ? (fill > 0 ? COLORS.white : EMPTY) : fill <= 0.05 ? EMPTY : flash ? COLORS.player : COLORS.playerLight)
        .setAlpha(fill > 0 && fill < 1 ? 0.55 + 0.45 * fill : 1);
    });
  }
}
