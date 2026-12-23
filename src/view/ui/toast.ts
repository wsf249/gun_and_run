import type Phaser from 'phaser';
import { playSound } from '../../sound';
import { DEPTH } from '../art/palette';
import { addArt } from '../art/sprites';
import { ART_SCALE, type MenuFrame } from '../art/sheets';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { addPlate } from './plates';
import { addText } from './text';

const shown = new WeakMap<Phaser.Scene, Phaser.GameObjects.Container>();
const STAYS_MS = 1700;
const HEIGHT = 92;

/** Says why something can't be done, in a few words that go by themselves. A new one takes the place of the last. */
export function toast(scene: Phaser.Scene, words: string, icon?: MenuFrame): void {
  playSound('denied');
  shown.get(scene)?.destroy();
  const label = addText(scene, 0, -2, words, 28, { fit: 540 });
  const iconSpace = icon === undefined ? 0 : 60;
  const width = label.displayWidth + iconSpace + 72;
  const box = scene.add.container(LOGICAL_WIDTH / 2, 0, [addPlate(scene, 'panel_teal', 0, 0, width, HEIGHT), label]).setDepth(DEPTH.toast);
  label.x = iconSpace / 2;
  if (icon !== undefined) box.add(addArt(scene, icon, 0).setScale(ART_SCALE * 0.7).setPosition(-width / 2 + 62, -3));
  const y = getLayout().safe.top + 160;
  box.y = y - 60;
  box.setAlpha(0);
  shown.set(scene, box);
  scene.tweens.add({ targets: box, y, alpha: 1, duration: 170, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: box, alpha: 0, delay: STAYS_MS, duration: 200, onComplete: () => box.destroy() });
}
