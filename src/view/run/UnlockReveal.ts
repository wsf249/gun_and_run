import type Phaser from 'phaser';
import type { Unlock } from '../../sim/modes/campaign';
import { playSound } from '../../sound';
import { COLORS, DEPTH } from '../art/palette';
import { ART_SCALE } from '../art/sheets';
import { addArt } from '../art/sprites';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { CarPicture } from '../menu/CarPicture';
import { iconFor, wordsFor } from '../menu/unlocks';
import { Button } from '../ui/Button';
import { addPlate } from '../ui/plates';
import { INKS, addText } from '../ui/text';

const DEAF_MS = 350;

/** One moment for each thing a win has opened, before the summary gets to the numbers. */
export class UnlockReveal {
  constructor(private readonly scene: Phaser.Scene) {}

  show(unlocks: readonly Unlock[], onDone: () => void): void {
    const [first, ...rest] = unlocks;
    if (first === undefined) return onDone();
    this.reveal(first, rest.length, () => this.show(rest, onDone));
  }

  private reveal(unlock: Unlock, left: number, onNext: () => void): void {
    const { scene } = this;
    const { height, safe } = getLayout();
    const x = LOGICAL_WIDTH / 2;
    const y = height * 0.4;
    playSound('unlock');
    const { kind, name, line } = wordsFor(unlock);
    const icon = iconFor(unlock);
    const power = unlock.kind === 'power';

    const shade = scene.add.rectangle(x, height / 2, LOGICAL_WIDTH + 40, height + 40, COLORS.plateDark, 0.97).setInteractive();
    const rays = [0, 15].map((angle, i) => addArt(scene, 'rays', 0).setPosition(x, y).setScale(ART_SCALE * (i === 0 ? 10 : 8)).setAngle(angle).setTint(power ? COLORS.power : COLORS.player).setAlpha(i === 0 ? 0.16 : 0.24));
    const prize = scene.add.container(x, y);
    if (icon === null && unlock.kind === 'car') prize.add(new CarPicture(scene, 0, 0, unlock.id, 2.5));
    else prize.add([addPlate(scene, power ? 'panel_purple' : 'panel_teal', 0, 0, 290, 290), addArt(scene, icon ?? 'ui_star', 0).setPosition(0, -4).setScale(ART_SCALE * 3.1)]);
    const words = [
      addText(scene, x, y - 262, kind, 40, { color: power ? INKS.power : INKS.teal }),
      addText(scene, x, y + 266, name, 74, { fit: 650 }),
      addText(scene, x, y + 352, line, 30, { color: INKS.white, wrap: 580 }),
    ];
    const openAt = scene.time.now + DEAF_MS;
    const box = scene.add.container(0, 0, [shade, ...rays, prize, ...words]).setDepth(DEPTH.overlay + 5);
    const next = new Button(scene, x, height - safe.bottom - 130, {
      width: 420,
      height: 126,
      kind: 'teal',
      label: left > 0 ? 'What else?' : 'Nice!',
      size: 46,
      silent: left > 0,
      onPress: () => {
        if (scene.time.now < openAt) return;
        box.destroy();
        onNext();
      },
    });
    box.add(next);
    for (const [i, ray] of rays.entries()) scene.tweens.add({ targets: ray, angle: `+=${i === 0 ? 360 : -360}`, duration: 26_000, repeat: -1 });
    prize.setScale(0.1);
    scene.tweens.add({ targets: prize, scale: 1, duration: 380, ease: 'Back.easeOut', easeParams: [2] });
    scene.tweens.add({ targets: prize, y: y - 12, delay: 400, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (const [i, word] of words.entries()) {
      const alpha = { from: 0, to: 1 };
      scene.tweens.add({ targets: word, alpha, delay: 120 + i * 90, duration: 180 });
    }
  }
}
