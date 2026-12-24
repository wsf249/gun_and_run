import type { Status } from '../../sim/run/Targets';
import { getSettings } from '../../save/session';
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
  /** 1 at the moment of a hit, 0 soon after: how far it is still knocked back. */
  get knock(): number {
    return this.flashMs / FLASH_MS;
  }
  /** Flashes `bodies` when hit and chills them while stunned or slowed. */
  tint(dtMs: number, status: Status, ...bodies: readonly Sprite[]): void {
    const hit = this.flashMs > 0;
    // Afterwards, so that even the longest frame shows it once.
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    const chilled = !hit && (status.stunnedMs > 0 || status.slowMs > 0);
    for (const body of bodies) tintBy(body, chilled, hit ? hitTint() : COLORS.white);
  }
}
export const FLASH_MS = 60;
/** Things under fire flicker many times a second, which is exactly what some players turn off. */
export const hitTint = (): number => (getSettings().flashes ? 0xffd9d0 : COLORS.white);
/** How far a hit pushes something up the road, in px. */
export const KNOCK_PX = 4;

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
