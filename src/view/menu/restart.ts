import type Phaser from 'phaser';
import { onSaveChangedElsewhere } from '../../save/session';
import { isLeaving } from '../ui/curtain';
import { LAYOUT_CHANGED_EVENT } from '../viewport';

/**
 * For menus: builds the scene again when the screen has a new shape, or when another tab has changed
 * the save it shows. `getData` supplies what `create` needs back.
 */
export function restartWhenStale(scene: Phaser.Scene, getData: () => object): void {
  const restart = (): void => {
    // The next screen will be up to date anyway.
    if (isLeaving()) return;
    // Once is enough, however many changes come before the engine gets round to it.
    stop();
    scene.scene.restart(getData());
  };
  const forget = onSaveChangedElsewhere(restart);
  const stop = (): void => {
    forget();
    scene.game.events.off(LAYOUT_CHANGED_EVENT, restart);
  };
  scene.game.events.on(LAYOUT_CHANGED_EVENT, restart);
  scene.events.once('shutdown', stop);
}
