import type Phaser from 'phaser';
import { isReplaced } from '../../offline';
import { playSound } from '../../sound';
import { COLORS } from '../art/palette';
import { isArtMissing } from '../art/sheets';
import { liftCover, offerRetry } from '../cover';
import { LOGICAL_WIDTH, getLayout } from '../layout';
import { fitCamera } from '../viewport';

const DEPTH = 1000;
const CLOSE_MS = 130;
const OPEN_MS = 210;
/** Loading that takes longer than this gets a bar. */
const PATIENCE_MS = 260;
const BAR_WIDTH = 320;

let leaving = false;
let arrived: () => void = () => {};
/** For the back button: hears when a new screen is there. */
export function onArrival(listener: () => void): void {
  arrived = listener;
}

/** From the tap that changes the screen until the next one is there: nothing else may be tapped. */
export const isLeaving = (): boolean => leaving;

type Doors = readonly [Phaser.GameObjects.Container, Phaser.GameObjects.Container];

/** Two steel doors with a teal seam. They never take a tap. */
function addDoors(scene: Phaser.Scene): Doors {
  const { height } = getLayout();
  const door = (top: boolean): Phaser.GameObjects.Container => {
    const half = height / 2;
    const seam = top ? half : 0;
    const inwards = top ? -1 : 1;
    const strip = (offset: number, thick: number, color: number): Phaser.GameObjects.Rectangle =>
      scene.add.rectangle(LOGICAL_WIDTH / 2, seam + inwards * (offset + thick / 2), LOGICAL_WIDTH, thick, color);
    const parts = [scene.add.rectangle(LOGICAL_WIDTH / 2, half / 2, LOGICAL_WIDTH, half + 2, COLORS.plateDark), strip(0, 14, COLORS.player), strip(14, 6, COLORS.ink), strip(20, 22, COLORS.plate), strip(42, 5, COLORS.ink)];
    return scene.add.container(0, top ? 0 : half, parts).setDepth(DEPTH).setScrollFactor(0, 0, true);
  };
  return [door(true), door(false)];
}

/** Leaves for another scene behind closing doors. Further calls until then do nothing. */
export function goTo(scene: Phaser.Scene, key: string, data: object = {}): void {
  if (leaving) return;
  leaving = true;
  playSound('doors');
  const { height } = getLayout();
  const [top, bottom] = addDoors(scene);
  top.y = -height / 2;
  bottom.y = height;
  // The files of this version are gone, so what comes next is the garage of the new one.
  const go = (): void => (isReplaced() ? window.location.reload() : void scene.scene.start(key, data));
  scene.tweens.add({ targets: top, y: 0, duration: CLOSE_MS, ease: 'Quad.easeIn' });
  scene.tweens.add({ targets: bottom, y: height / 2, duration: CLOSE_MS, ease: 'Quad.easeIn', onComplete: go });
}

/**
 * Call first in a scene's `preload`: the doors stay shut until it has been created, or until the
 * scene after it if they are not to open here. If a file can't be had the scene is never created,
 * as it would draw holes; the player is asked to try again instead.
 */
export function behindDoors(scene: Phaser.Scene, opens = true): void {
  fitCamera(scene);
  liftCover();
  const { height } = getLayout();
  const [top, bottom] = addDoors(scene);
  const back = scene.add.rectangle(LOGICAL_WIDTH / 2, height / 2, BAR_WIDTH + 12, 28, COLORS.ink).setDepth(DEPTH).setVisible(false);
  const bar = scene.add.rectangle(LOGICAL_WIDTH / 2 - BAR_WIDTH / 2, height / 2, BAR_WIDTH, 16, COLORS.playerLight).setOrigin(0, 0.5).setDepth(DEPTH).setScale(0, 1).setVisible(false);
  const since = performance.now();
  const progress = (share: number): void => {
    const slow = performance.now() - since > PATIENCE_MS;
    back.setVisible(slow);
    bar.setVisible(slow).setScale(share, 1);
  };
  scene.load.on('progress', progress);
  scene.load.once('postprocess', () => {
    if (!isArtMissing(scene)) return;
    // Without this the engine goes on to `create`.
    scene.load.off('complete');
    scene.events.off('create', open);
    offerRetry(() => (isReplaced() ? window.location.reload() : void scene.scene.restart()));
  });
  const open = (): void => {
    scene.load.off('progress', progress);
    leaving = false;
    arrived();
    back.destroy();
    bar.destroy();
    if (!opens) return;
    scene.tweens.add({ targets: top, y: -height / 2 - 20, duration: OPEN_MS, ease: 'Quad.easeIn' });
    scene.tweens.add({ targets: bottom, y: height + 20, duration: OPEN_MS, ease: 'Quad.easeIn', onComplete: () => [top, bottom].forEach((door) => door.destroy()) });
  };
  scene.events.once('create', open);
}
