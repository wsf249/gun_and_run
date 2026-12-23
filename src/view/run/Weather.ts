import type Phaser from 'phaser';
import { getSettings } from '../../save/session';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { ART_SCALE } from '../art/sheets';
import type { RoadLook } from '../art/looks';
import { DEPTH } from '../art/palette';
import { addArt, addFill, type Sprite } from '../art/sprites';
import { picture } from '../quality';

/** The rain sprite is drawn at half size. */
const RAIN_SCALE = ART_SCALE * 2;
const RAIN = { width: 180, height: 300, pxPerMs: 1.5, slant: -0.16, alpha: 0.5 } as const;
/** Lightning: two soft pulses, far apart, on the ground only. Never enough to dazzle. */
const STRIKE = { everyMs: 9000, spreadMs: 6000, lastsMs: 420, alpha: 0.3 } as const;

/** Rain and lightning for the storm. Looks without a storm draw nothing. */
export class Weather {
  private readonly rain: Sprite[] = [];
  private readonly flash: Sprite | null = null;
  private nextStrikeMs = STRIKE.everyMs * 0.5;
  private strikeMs = 0;

  constructor(scene: Phaser.Scene, look: RoadLook) {
    if (!look.storm) return;
    const { height } = getLayout();
    const columns = Math.ceil(LOGICAL_WIDTH / RAIN.width) + 1;
    const rows = Math.ceil(height / RAIN.height) + 1;
    for (let i = 0; i < columns * rows; i++) {
      this.rain.push(addArt(scene, 'rain', DEPTH.weather).setScale(RAIN_SCALE).setAlpha(RAIN.alpha).setScrollFactor(0));
    }
    this.flash = addFill(scene, 0xdbeafe, DEPTH.lightning)
      .setPosition(LOGICAL_WIDTH / 2, height / 2)
      .setDisplaySize(LOGICAL_WIDTH, height)
      .setScrollFactor(0)
      .setVisible(false);
  }

  update(dtMs: number, timeMs: number): void {
    if (this.flash === null) return;
    const { height } = getLayout();
    const columns = Math.ceil(LOGICAL_WIDTH / RAIN.width) + 1;
    const span = (this.rain.length / columns) * RAIN.height;
    const raining = picture().weather;
    this.rain.forEach((drop, i) => {
      if (drop.visible !== raining) drop.setVisible(raining);
      if (!raining) return;
      const column = i % columns;
      // Columns start at different heights, so the pattern doesn't show.
      const y = (Math.floor(i / columns) * RAIN.height + column * 113 + timeMs * RAIN.pxPerMs) % span;
      drop.setPosition(column * RAIN.width + (y - height / 2) * RAIN.slant, y - RAIN.height / 2);
    });

    this.nextStrikeMs -= dtMs;
    if (this.nextStrikeMs <= 0) {
      this.nextStrikeMs = STRIKE.everyMs + Math.random() * STRIKE.spreadMs;
      this.strikeMs = STRIKE.lastsMs;
    }
    this.strikeMs = Math.max(0, this.strikeMs - dtMs);
    const left = this.strikeMs / STRIKE.lastsMs;
    const pulse = left > 0.7 ? (left - 0.7) / 0.3 : left / 0.7;
    this.flash.setVisible(left > 0 && getSettings().flashes).setAlpha(STRIKE.alpha * pulse);
  }
}
