/** Logical canvas size: width is fixed, height follows the device's shape within limits. */
export const LOGICAL_WIDTH = 720;
export const MIN_LOGICAL_HEIGHT = 1280;
export const MAX_LOGICAL_HEIGHT = 1600;

export interface Insets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface Layout {
  readonly width: number;
  readonly height: number;
  /** Logical pixels to keep clear of notches, rounded corners and the home bar. */
  readonly safe: Insets;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Height that fills a viewport of this shape; outside the limits the canvas is letterboxed. */
export function logicalHeightFor(viewWidth: number, viewHeight: number): number {
  if (!(viewWidth > 0) || !(viewHeight > 0)) return MIN_LOGICAL_HEIGHT;
  const filling = Math.round((LOGICAL_WIDTH * viewHeight) / viewWidth);
  return Math.min(MAX_LOGICAL_HEIGHT, Math.max(MIN_LOGICAL_HEIGHT, filling));
}

/**
 * Screen insets (CSS px) as logical px inside the canvas. Letterbox bars already keep the canvas
 * clear of a notch, so only what still reaches into the canvas counts.
 */
export function logicalSafeInsets(
  viewWidth: number,
  viewHeight: number,
  logicalHeight: number,
  css: Insets,
): Insets {
  const scale = Math.min(viewWidth / LOGICAL_WIDTH, viewHeight / logicalHeight);
  if (!(scale > 0)) return NO_INSETS;
  const barX = (viewWidth - LOGICAL_WIDTH * scale) / 2;
  const barY = (viewHeight - logicalHeight * scale) / 2;
  const reach = (inset: number, bar: number): number => Math.ceil(Math.max(0, inset - bar) / scale);
  return {
    top: reach(css.top, barY),
    right: reach(css.right, barX),
    bottom: reach(css.bottom, barY),
    left: reach(css.left, barX),
  };
}

let current: Layout = { width: LOGICAL_WIDTH, height: MIN_LOGICAL_HEIGHT, safe: NO_INSETS };

/** Read this when positioning things; never cache the height across scenes. */
export function getLayout(): Layout {
  return current;
}

export function setLayout(next: Layout): void {
  current = next;
}
