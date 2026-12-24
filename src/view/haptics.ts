import type { RunEvent } from '../sim/run/events';
import { getSettings } from '../save/session';

/** Milliseconds on, off, on … */
type Pattern = number | readonly number[];

/** Only Android browsers can; on an iPhone this waits for the app version. */
export const canVibrate = (): boolean => typeof navigator.vibrate === 'function';

export function buzz(pattern: Pattern): void {
  // Before the first tap the browser would only complain.
  if ((navigator.userActivation as UserActivation | undefined)?.hasBeenActive === false) return;
  if (canVibrate() && getSettings().vibration) navigator.vibrate(typeof pattern === 'number' ? pattern : [...pattern]);
}

/** The big moments of a run and nothing else: a phone that always hums says nothing. */
const PATTERNS: Partial<Record<RunEvent['type'], Pattern>> = {
  carHit: 30,
  vehicleHit: 45,
  crateBroken: 25,
  overdrive: [15, 40, 15],
  bossEntered: [25, 70, 25, 70, 50],
  bossSlammed: 45,
  bossPartLost: 35,
  bossDefeated: [40, 50, 90],
  chargeStarted: [20, 50, 40],
  barricadeBroken: 18,
  barricadeHeld: 70,
};
const MULTIPLIED: Pattern = 35;
const WRECKED: Pattern = [60, 60, 140];

/** Raiders at the car hurt it many times a second. */
const REST_MS = 420;
const lengthOf = (pattern: Pattern): number => (typeof pattern === 'number' ? pattern : pattern.reduce((sum, ms) => sum + ms, 0));

export function patternFor(event: RunEvent): Pattern | null {
  if (event.type === 'gatePassed') return event.value.op === 'times' ? MULTIPLIED : null;
  if (event.type === 'runEnded') return event.reason === 'wrecked' ? WRECKED : null;
  return PATTERNS[event.type] ?? null;
}

/** Feels a run's events, with a rest after each. Only something longer may cut into that. */
export class Haptics {
  private restMs = 0;
  private last = 0;

  hear(event: RunEvent): void {
    const pattern = patternFor(event);
    if (pattern === null) return;
    const length = lengthOf(pattern);
    if (this.restMs > 0 && length <= this.last) return;
    this.restMs = length + REST_MS;
    this.last = length;
    buzz(pattern);
  }

  update(dtMs: number): void {
    this.restMs = Math.max(0, this.restMs - dtMs);
  }
}
