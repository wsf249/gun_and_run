import type { PowerId } from '../../src/sim/content/powers';

/** What a thumb and an eye can do. */
export interface Limits {
  /** From seeing something to moving. */
  readonly delayMs: number;
  /** Units a second across the road. */
  readonly thumbSpeed: number;
  /** Standard deviation of where the thumb ends up. */
  readonly aimError: number;
}

export interface Habits {
  readonly limits: Limits;
  /** Share of dangers it doesn't notice at all. */
  readonly misses: number;
  /** Share of gate pairs where it takes whichever side is nearer. */
  readonly careless: number;
  /** Chance at each look at the road that its mind is elsewhere and the thumb stays where it was. */
  readonly lapses: number;
  /** Share of packs it thinks of dodging when that would pay. */
  readonly dodges: number;
  /** Goes for the gate with the bigger number on it, multipliers first, whatever that means for the squad. */
  readonly countsOnly: boolean;
  /** Goes for weak points rather than just the middle of whatever is big. */
  readonly knowsBosses: boolean;
  /** Powers it is after, best first: it takes them whenever it can, and rerolls for them. Null for someone who takes what comes. */
  readonly build: readonly PowerId[] | null;
}

/** All the numbers in here are guesses. Nobody has been measured yet: see "What the bots assume" in STATS.md. */
const NEWCOMER: Habits = { limits: { delayMs: 430, thumbSpeed: 650, aimError: 32 }, misses: 0.4, careless: 0.25, lapses: 0.55, dodges: 0.25, countsOnly: false, knowsBosses: false, build: null };
const AVERAGE: Habits = { limits: { delayMs: 280, thumbSpeed: 850, aimError: 16 }, misses: 0.14, careless: 0.08, lapses: 0.3, dodges: 0.7, countsOnly: false, knowsBosses: true, build: null };
const EXPERT: Habits = { limits: { delayMs: 200, thumbSpeed: 1000, aimError: 8 }, misses: 0.03, careless: 0.01, lapses: 0.1, dodges: 0.95, countsOnly: false, knowsBosses: true, build: null };
export const FLAWLESS: Habits = { limits: { delayMs: 0, thumbSpeed: 900, aimError: 0 }, misses: 0, careless: 0, lapses: 0, dodges: 1, countsOnly: false, knowsBosses: true, build: null };

/** Somebody to play as. Each factor makes one limit worse (above 1) or better, to see how much a result leans on it. */
export interface Person {
  /** 0 is a newcomer, 1 the average player, 2 an expert. */
  readonly skill: number;
  readonly delay?: number;
  readonly aim?: number;
  readonly lapses?: number;
  readonly countsOnly?: boolean;
  readonly build?: readonly PowerId[];
}

export function habitsOf({ skill, delay = 1, aim = 1, lapses = 1, countsOnly = false, build }: Person): Habits {
  const [from, to] = skill < 1 ? [NEWCOMER, AVERAGE] : [AVERAGE, EXPERT];
  const t = Math.min(1, skill < 1 ? skill : skill - 1);
  const mix = (a: number, b: number): number => a + (b - a) * t;
  return {
    limits: {
      delayMs: mix(from.limits.delayMs, to.limits.delayMs) * delay,
      thumbSpeed: mix(from.limits.thumbSpeed, to.limits.thumbSpeed),
      aimError: mix(from.limits.aimError, to.limits.aimError) * aim,
    },
    misses: Math.min(0.9, mix(from.misses, to.misses) * lapses),
    careless: Math.min(0.9, mix(from.careless, to.careless) * lapses),
    lapses: Math.min(0.9, mix(from.lapses, to.lapses) * lapses),
    dodges: mix(from.dodges, to.dodges),
    countsOnly,
    knowsBosses: skill >= 0.5,
    build: build ?? null,
  };
}

/** Runs until someone has come about two thirds of the way from newcomer to their best. */
const LEARNING_RUNS = 4.5;

/** Skill after this many runs of someone who starts as a newcomer and ends up at `best`. */
export function learned(runs: number, best = 1): number {
  return best * (1 - Math.exp(-runs / LEARNING_RUNS));
}
