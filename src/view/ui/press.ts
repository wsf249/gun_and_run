import type Phaser from 'phaser';
import { playSound } from '../../sound';
import { isLeaving } from './curtain';

/** Smallest side of anything that can be tapped: 44 CSS px on a phone 360 wide. */
export const MIN_TOUCH = 88;

/**
 * Fires only when the press also began on the target. Panels pop up mid-drag, and lifting the
 * steering thumb must not pick whatever appeared under it. `silent` is for taps whose result has a
 * sound of its own.
 */
export function onTap(target: Phaser.GameObjects.GameObject, onPress: () => void, silent = false): void {
  let pressed = false;
  target.on('pointerdown', () => {
    pressed = true;
  });
  target.on('pointerout', () => {
    pressed = false;
  });
  target.on('pointerup', () => {
    if (!pressed) return;
    pressed = false;
    // The screen is already on its way to another one.
    if (isLeaving()) return;
    if (!silent) playSound('tap');
    onPress();
  });
}

/** Gives under the thumb and springs back. */
export function squash(target: Phaser.GameObjects.Container): void {
  const { scene } = target;
  const to = (scale: number, duration: number, ease: string): void => {
    scene.tweens.killTweensOf(target);
    scene.tweens.add({ targets: target, scaleX: scale, scaleY: scale, duration, ease });
  };
  target.on('pointerdown', () => to(0.93, 50, 'Quad.easeOut'));
  target.on('pointerout', () => to(1, 90, 'Quad.easeOut'));
  target.on('pointerup', () => to(1, 220, 'Back.easeOut'));
}
