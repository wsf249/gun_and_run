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

/** Canvas pixels for each logical one. Everything is placed in logical pixels; only cameras know. */
let renderScale = 1;
const SHARPEST = 1.5;

let sharpest = 1;
/** The finest picture this screen can show, up to 1080 wide. */
export const sharpestScale = (): number => sharpest;

/** Hardly sharper isn't worth its price. */
function measureSharpness(): number {
  const { clientWidth, clientHeight } = viewElement();
  const { height } = getLayout();
  const shown = Math.min(clientWidth, (clientHeight * LOGICAL_WIDTH) / height) * window.devicePixelRatio;
  const scale = Math.min(SHARPEST, shown / LOGICAL_WIDTH);
  return scale < 1.2 ? 1 : scale;
}

function resizeCanvas(game: Phaser.Game): void {
  const { width, height } = getLayout();
  game.scale.setGameSize(Math.round(width * renderScale), Math.round(height * renderScale));
  for (const scene of game.scene.getScenes(false)) if (scene.cameras?.main) fitCamera(scene);
}

export function setRenderScale(game: Phaser.Game, scale: number): void {
  if (scale === renderScale) return;
  renderScale = scale;
  resizeCanvas(game);
  game.scale.refresh();
}

/** Makes a scene's camera show the logical screen. `behindDoors` does this for every scene. */
export function fitCamera(scene: Phaser.Scene): void {
  const { width, height } = getLayout();
  scene.cameras.main.setSize(Math.round(width * renderScale), Math.round(height * renderScale)).setOrigin(0, 0).setZoom(renderScale);
}

/** Where a finger is across the screen, in logical pixels. */
export const fingerX = (pointer: { readonly x: number }): number => pointer.x / renderScale;

/** Call before creating the game so the first canvas already has the right shape. */
export function initLayout(): Layout {
  setLayout(measureLayout());
  sharpest = measureSharpness();
  return getLayout();
}

function refreshLayout(game: Phaser.Game): void {
  const next = measureLayout();
  const prev = getLayout();
  game.scale.getParentBounds();
  if (!sameLayout(prev, next)) {
    setLayout(next);
    sharpest = measureSharpness();
    if (prev.height !== next.height) resizeCanvas(game);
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
