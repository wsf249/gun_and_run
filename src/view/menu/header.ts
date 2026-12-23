import Phaser from 'phaser';
import { COLORS, DEPTH } from '../art/palette';
import { ART_SCALE } from '../art/sheets';
import { addArt } from '../art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { onBack } from '../ui/back';
import { addIconButton } from '../ui/Button';
import { addPlate } from '../ui/plates';
import { addText, count, type Label } from '../ui/text';

const SCRAP = { width: 178, height: 72 } as const;
const ROLL_MS = 420;

/** How much scrap there is. x is its left edge. */
export class ScrapCounter extends Phaser.GameObjects.Container {
  private readonly number: Label;
  private readonly shown: { value: number };

  constructor(scene: Phaser.Scene, x: number, y: number, value: number) {
    super(scene, x + SCRAP.width / 2, y);
    scene.add.existing(this);
    this.shown = { value };
    this.number = addText(scene, 26, -1, '', 30);
    this.add([addPlate(scene, 'well', 0, 0, SCRAP.width, SCRAP.height), addArt(scene, 'ui_scrap', 0).setScale(ART_SCALE * 0.72).setPosition(-SCRAP.width / 2 + 38, 0), this.number]);
    this.write();
    this.setDepth(DEPTH.hud);
  }

  /** Rolls to the new amount. */
  set(value: number): void {
    this.scene.tweens.killTweensOf(this.shown);
    this.scene.tweens.add({ targets: this.shown, value, duration: ROLL_MS, ease: 'Quad.easeOut', onUpdate: () => this.write() });
  }

  private write(): void {
    this.number.setText(count(this.shown.value));
    this.number.setScale(Math.min(1, (SCRAP.width - 76) / this.number.width));
  }
}

export const HEADER_HEIGHT = 112;

/** Back, a title and the scrap, clear of any notch. Returns the counter. */
export function addHeader(scene: Phaser.Scene, title: string, scrap: number, goBack: () => void): ScrapCounter {
  const { safe } = getLayout();
  const y = safe.top + 60;
  scene.add.rectangle(LOGICAL_WIDTH / 2, 0, LOGICAL_WIDTH, safe.top + HEADER_HEIGHT, COLORS.plateDark).setOrigin(0.5, 0).setDepth(DEPTH.hud - 1);
  scene.add.rectangle(LOGICAL_WIDTH / 2, safe.top + HEADER_HEIGHT, LOGICAL_WIDTH, 6, COLORS.ink).setDepth(DEPTH.hud - 1);
  addIconButton(scene, 64, y, 'ui_back', goBack).setDepth(DEPTH.hud);
  onBack(scene, goBack);
  addText(scene, LOGICAL_WIDTH / 2 - 26, y, title, 46, { fit: 370 }).setDepth(DEPTH.hud);
  return new ScrapCounter(scene, LOGICAL_WIDTH - 20 - SCRAP.width, y, scrap);
}
