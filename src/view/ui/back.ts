import type Phaser from 'phaser';
import { isLeaving } from './curtain';

const stacks = new WeakMap<Phaser.Scene, (() => void)[]>();

/** How many things Escape would have to close; also how high the next panel has to lie. */
export const panelsOpen = (scene: Phaser.Scene): number => stacks.get(scene)?.length ?? 0;

/**
 * What Escape does. The latest one wins, so a panel on top closes first. Returns a function that
 * takes it away again.
 */
export function onBack(scene: Phaser.Scene, goBack: () => void): () => void {
  let stack = stacks.get(scene);
  if (stack === undefined) {
    const fresh: (() => void)[] = [];
    stack = fresh;
    stacks.set(scene, fresh);
    const press = (): void => {
      if (!isLeaving()) fresh.at(-1)?.();
    };
    scene.input.keyboard?.on('keydown-ESC', press);
    scene.events.once('shutdown', () => {
      scene.input.keyboard?.off('keydown-ESC', press);
      stacks.delete(scene);
    });
  }
  const own = stack;
  own.push(goBack);
  return () => {
    const at = own.lastIndexOf(goBack);
    if (at >= 0) own.splice(at, 1);
  };
}
