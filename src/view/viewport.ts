import type Phaser from 'phaser';
import {
  LOGICAL_WIDTH,
  getLayout,
  logicalHeightFor,
  logicalSafeInsets,
  setLayout,
  type Insets,
  type Layout,
} from './layout';

/** Emitted on `game.events` after `getLayout()` has new values. */
export const LAYOUT_CHANGED_EVENT = 'layout-changed' as const;

/** Logical height frozen for the current run, or null while in menus. */
let lockedHeight: number | null = null;

function readCssInsets(): Insets {
  const style = getComputedStyle(document.documentElement);
  const px = (name: string): number => parseFloat(style.getPropertyValue(name)) || 0;
  return {
    top: px('--safe-top'),
    right: px('--safe-right'),
    bottom: px('--safe-bottom'),
    left: px('--safe-left'),
  };
}

/** The canvas parent, which `index.html` stretches over the whole visible viewport. */
function viewElement(): HTMLElement {
  return document.getElementById('app') ?? document.documentElement;
}

function measureLayout(): Layout {
  const { clientWidth, clientHeight } = viewElement();
  const height = lockedHeight ?? logicalHeightFor(clientWidth, clientHeight);
  const safe = logicalSafeInsets(clientWidth, clientHeight, height, readCssInsets());
  return { width: LOGICAL_WIDTH, height, safe };
}

function sameLayout(a: Layout, b: Layout): boolean {
  return (
    a.height === b.height &&
    a.safe.top === b.safe.top &&
    a.safe.right === b.safe.right &&
    a.safe.bottom === b.safe.bottom &&
    a.safe.left === b.safe.left
  );
}

/** Call before creating the game so the first canvas already has the right shape. */
export function initLayout(): Layout {
  setLayout(measureLayout());
  return getLayout();
}

function refreshLayout(game: Phaser.Game): void {
  const next = measureLayout();
  const prev = getLayout();
  game.scale.getParentBounds();
  if (!sameLayout(prev, next)) {
    setLayout(next);
    if (prev.height !== next.height) {
      game.scale.setGameSize(next.width, next.height);
    }
    game.events.emit(LAYOUT_CHANGED_EVENT);
  }
  game.scale.refresh();
}

/** Keeps the layout in step with rotation, resizing and mobile browser bars. */
export function watchViewport(game: Phaser.Game): void {
  new ResizeObserver(() => refreshLayout(game)).observe(viewElement());
}

/**
 * A run keeps the height it started with, so rotating the phone or a sliding address bar never
 * moves the road under the player; the canvas is letterboxed instead. Menus use the new shape.
 */
export function lockRunHeight(game: Phaser.Game): () => void {
  lockedHeight = getLayout().height;
  return () => {
    lockedHeight = null;
    refreshLayout(game);
  };
}

/** For menus: rebuild the scene in the new shape. `getData` supplies what `init` needs back. */
export function restartOnLayoutChange(scene: Phaser.Scene, getData: () => object): void {
  const restart = (): void => {
    scene.scene.restart(getData());
  };
  scene.game.events.on(LAYOUT_CHANGED_EVENT, restart);
  scene.events.once('shutdown', () => scene.game.events.off(LAYOUT_CHANGED_EVENT, restart));
}
