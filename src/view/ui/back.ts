import type Phaser from 'phaser';
import { isLeaving, onArrival } from './curtain';

/** What is open in each running scene, latest last. */
const stacks = new Map<Phaser.Scene, (() => void)[]>();
let changed: () => void = () => {};

/** How many things Escape would have to close; also how high the next panel has to lie. */
export const panelsOpen = (scene: Phaser.Scene): number => stacks.get(scene)?.length ?? 0;

/** Whether there is anything to close or to go back to: everywhere but in the bare garage. Null between two screens. */
export const canGoBack = (): boolean | null => (isLeaving() ? null : latest() !== undefined);

const latest = (): (() => void) | undefined => [...stacks.values()].reverse().find((stack) => stack.length > 0)?.at(-1);

/** Does what Escape does, on whatever is on screen. */
export function goBack(): void {
  if (!isLeaving()) latest()?.();
}

/** For the browser's own back button: hears whenever `canGoBack` may have changed. */
export function onBackChange(listener: () => void): void {
  changed = listener;
  onArrival(listener);
}

/**
 * What Escape does. The latest one wins, so a panel on top closes first. Returns a function that
 * takes it away again.
 */
export function onBack(scene: Phaser.Scene, act: () => void): () => void {
  let stack = stacks.get(scene);
  if (stack === undefined) {
    stack = [];
    stacks.set(scene, stack);
    scene.input.keyboard?.on('keydown-ESC', goBack);
    scene.events.once('shutdown', () => {
      scene.input.keyboard?.off('keydown-ESC', goBack);
      stacks.delete(scene);
      changed();
    });
  }
  const own = stack;
  own.push(act);
  changed();
  return () => {
    const at = own.lastIndexOf(act);
    if (at >= 0) own.splice(at, 1);
    changed();
  };
}
