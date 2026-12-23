import type { Status } from '../../sim/run/Targets';
import { COLORS } from '../art/palette';
import { KeyedViews, hiddenPool, tintBy, type Sprite } from '../art/sprites';

/** What a view needs to know about the frame being drawn. */
export interface Frame {
  readonly dtMs: number;
  readonly timeMs: number;
  /** How far the sim is into its next step. */
  readonly alpha: number;
}

/** A group of parts that show and hide together. */
export class Parts {
  flashMs = 0;
  constructor(private readonly parts: readonly { setVisible(on: boolean): unknown; destroy(): void }[]) {}
  setVisible(on: boolean): void {
    for (const part of this.parts) part.setVisible(on);
    this.flashMs = 0;
  }
  destroy(): void {
    for (const part of this.parts) part.destroy();
  }
  /** Flashes `bodies` when hit and chills them while stunned or slowed. */
  tint(dtMs: number, status: Status, ...bodies: readonly Sprite[]): void {
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    const hit = this.flashMs > 0;
    const chilled = !hit && (status.stunnedMs > 0 || status.slowMs > 0);
    for (const body of bodies) tintBy(body, chilled, hit ? HIT_TINT : COLORS.white);
  }
}
export const FLASH_MS = 60;
export const HIT_TINT = 0xffd9d0;

export function pooledViews<S extends { readonly id: number }, V extends Parts>(
  create: () => V,
  draw: (view: V, item: S) => void,
): KeyedViews<S, V> {
  const pool = hiddenPool(create);
  return new KeyedViews<S, V>(
    () => {
      const view = pool.acquire();
      view.setVisible(true);
      return view;
    },
    draw,
    (view) => pool.release(view),
  );
}
