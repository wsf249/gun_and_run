import type { RunEvent } from '../sim/run/events';
import { getSettings } from '../save/session';

/** Only Android browsers can; on an iPhone this waits for the app version. */
export const canVibrate = (): boolean => typeof navigator.vibrate === 'function';

/** Milliseconds on, off, on … */
export function buzz(pattern: number | number[]): void {
  if (canVibrate() && getSettings().vibration) navigator.vibrate(pattern);
}

const PATTERNS: Partial<Record<RunEvent['type'], number | number[]>> = {
  carHit: 35,
  crateBroken: 25,
  barricadeBroken: 20,
  bossSlammed: 45,
  bossPartLost: 30,
  bossDefeated: [40, 50, 90],
};

/** The big moments of a run. Gates stay quiet unless they double the squad. */
export function feel(event: RunEvent): void {
  if (event.type === 'gatePassed') {
    if (event.value.op === 'times') buzz(30);
    return;
  }
  if (event.type === 'runEnded') return buzz(event.reason === 'wrecked' ? 140 : [30, 40, 60]);
  const pattern = PATTERNS[event.type];
  if (pattern !== undefined) buzz(pattern);
}
