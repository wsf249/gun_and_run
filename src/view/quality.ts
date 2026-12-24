import type Phaser from 'phaser';
import { getDebugParams, isDebugSession } from '../debug/debugParams';
import { setRenderScale, sharpestScale } from './viewport';

/** What the picture may cost. Only looks: no rule ever reads this. */
export interface Picture {
  /** Canvas pixels for each logical one. */
  readonly scale: number;
  /** Share of the usual sparks, smoke and dust. */
  readonly particles: number;
  readonly runnerShadows: boolean;
  /** Rain and shimmering heat. */
  readonly weather: boolean;
}

/** Cheapest first. The last one is only for sharp screens. */
const SHARP = 3;
const PICTURES: readonly Picture[] = [
  { scale: 0.75, particles: 0.3, runnerShadows: false, weather: false },
  { scale: 1, particles: 0.6, runnerShadows: false, weather: false },
  { scale: 1, particles: 1, runnerShadows: true, weather: true },
  { scale: 1.5, particles: 1, runnerShadows: true, weather: true },
];
export const HIGHEST_QUALITY = PICTURES.length - 1;

/** A frame longer than this was too late for 60 a second; one longer than `STALL_MS` says nothing. */
const LATE_MS = 21;
const STALL_MS = 250;
/** Frames are judged this long at a time, after a pause for whatever has just changed. */
const WINDOW_MS = 1500;
const SETTLE_MS = 700;
/** With this share of the frames late, something has to go. */
const TOO_MANY_LATE = 0.35;
/** Some phones draw 30 frames a second to save power, whatever there is to draw. */
const CAP = { fromMs: 30, toMs: 37, spreadMs: 4 } as const;

/** Watches how long frames take and says which quality the device can keep up with. Never goes back up while playing. */
export class FrameJudge {
  private readonly frames: number[] = [];
  private judgedMs = 0;
  private settleMs = SETTLE_MS;
  private done = false;

  constructor(private level: number) {}

  /** Call for every frame of play; returns the quality to use from now on. */
  frame(ms: number): number {
    if (this.done || ms <= 0 || ms > STALL_MS) return this.level;
    if (this.settleMs > 0) {
      this.settleMs -= ms;
      return this.level;
    }
    this.frames.push(ms);
    this.judgedMs += ms;
    if (this.judgedMs >= WINDOW_MS) this.judge();
    return this.level;
  }

  private judge(): void {
    const sorted = [...this.frames].sort((a, b) => a - b);
    this.frames.length = 0;
    this.judgedMs = 0;
    const late = sorted.filter((ms) => ms > LATE_MS).length / sorted.length;
    if (late < TOO_MANY_LATE) return;
    this.settleMs = SETTLE_MS;
    if (this.level > 0) {
      this.level -= 1;
      return;
    }
    const at = (share: number): number => sorted[Math.floor(share * (sorted.length - 1))]!;
    const capped = at(0.5) > CAP.fromMs && at(0.5) < CAP.toMs && at(0.9) - at(0.1) < CAP.spreadMs;
    // Nothing helped, so it might as well look good.
    if (capped) this.level = SHARP - 1;
    this.done = true;
  }
}

const KEY = 'gun-and-run-picture';
/** A phone that was hot or busy gets another chance after this long. */
const TRY_AGAIN_MS = 3 * 24 * 3600_000;

interface Kept {
  readonly level: number;
  readonly at: number;
}

function readKept(): Kept | null {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
    if (typeof kept !== 'object' || kept === null) return null;
    const { level, at } = kept as Partial<Record<keyof Kept, unknown>>;
    return typeof level === 'number' && PICTURES[level] !== undefined && typeof at === 'number' ? { level, at } : null;
  } catch {
    return null;
  }
}

function keep(level: number): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ level, at: Date.now() } satisfies Kept));
  } catch {
    // Then it will be found out again next time.
  }
}

/** Sharp where the screen shows it and the device looks strong enough to try. */
function best(): number {
  const { hardwareConcurrency = 4, deviceMemory = 4 } = navigator as Navigator & { readonly deviceMemory?: number };
  return sharpestScale() > 1 && hardwareConcurrency >= 4 && deviceMemory >= 4 ? SHARP : SHARP - 1;
}

const pinned = getDebugParams().quality;
let level = SHARP - 1;
let judge = new FrameJudge(level);

/** The picture to draw right now. */
export const picture = (): Picture => PICTURES[level]!;

function use(game: Phaser.Game, next: number): void {
  level = next;
  setRenderScale(game, Math.min(sharpestScale(), picture().scale));
}

/** Call once, as soon as there is a game. */
export function startPicture(game: Phaser.Game): void {
  const kept = isDebugSession(getDebugParams()) ? null : readKept();
  const known = kept !== null && Date.now() - kept.at < TRY_AGAIN_MS ? kept.level : HIGHEST_QUALITY;
  use(game, pinned ?? Math.min(best(), known));
  judge = new FrameJudge(level);
}

/** Call with the real length of every frame of play. Steps down as soon as the device can't keep up. */
export function watchFrame(game: Phaser.Game, ms: number): void {
  if (pinned !== null) return;
  const next = judge.frame(ms);
  if (next === level) return;
  use(game, next);
  if (!isDebugSession(getDebugParams())) keep(next);
}
