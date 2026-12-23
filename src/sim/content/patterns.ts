/**
 * Hand-made moments. A pattern says what stands where around one gate pair; the director fills in
 * the numbers. `best` / `other` are the sides of the better and worse gate, mirrored at random.
 */
import type { PackKind } from './enemies';

export type GatePairKind =
  | 'twoAdds'
  | 'addOrSubtract'
  | 'twoSubtracts'
  | 'multiplyOrAdd'
  | 'divideOrSubtract'
  | 'finalMultiply'
  /** Stage 1's first gates: one obviously good, then one that only shooting makes good. */
  | 'lessonChoice'
  | 'lessonCharge'
  /** Stage 2's first multiplier: always a ×2. */
  | 'lessonMultiply';

export type PatternSide = 'best' | 'other' | 'middle';

/** `leadMs` is how long before the gate it reaches you, or for vehicles that stay, comes into sight. */
export type PatternExtra =
  /** `size` scales the mode's pack size for this moment. */
  | { readonly kind: 'pack'; readonly side: PatternSide; readonly leadMs: number; readonly size: number; readonly variant?: PackKind }
  /** `tough` scales the mode's crate health, for one that there is less time to shoot at. */
  | { readonly kind: 'crate'; readonly side: PatternSide; readonly leadMs: number; readonly tough?: number }
  /** Marks the lane the car is in. */
  | { readonly kind: 'rammer'; readonly leadMs: number }
  | { readonly kind: 'shieldTruck' | 'bomber' | 'drumTruck'; readonly side: PatternSide; readonly leadMs: number }
  /** `side` is the one the chain leaves open. */
  | { readonly kind: 'chainPair'; readonly side: 'best' | 'other'; readonly leadMs: number }
  | { readonly kind: 'wreck'; readonly side: PatternSide; readonly leadMs: number }
  /** A row of mines with room to pass on `side`. */
  | { readonly kind: 'mines'; readonly side: PatternSide; readonly leadMs: number }
  /** A wall with a gap of `room` on `side`. */
  | { readonly kind: 'gap'; readonly side: PatternSide; readonly leadMs: number; readonly room: number };

/** What a player must have met before a pattern is fair. Plain raiders, gates and crates always are. */
export type Threat = 'rammer' | 'hazards' | 'shieldTruck' | 'bomber' | 'leaper' | 'chainPair' | 'drumTruck' | 'weaver' | 'slidingGates';

export interface Pattern {
  /** 1 easy, 2 busy, 3 hard, 4 several things at once. */
  readonly difficulty: 1 | 2 | 3 | 4;
  readonly gates: GatePairKind;
  /** The line between the two gates slides from side to side. */
  readonly slides?: true;
  readonly extras: readonly PatternExtra[];
}

export const PATTERNS = {
  opening: { difficulty: 1, gates: 'twoAdds', extras: [] },
  /** Nothing in the way: put your shots into a gate. */
  charge: { difficulty: 1, gates: 'addOrSubtract', extras: [] },
  crateBesideGate: {
    difficulty: 1,
    gates: 'twoAdds',
    extras: [{ kind: 'crate', side: 'other', leadMs: 1300 }],
  },
  crateBeforeRed: {
    difficulty: 1,
    gates: 'addOrSubtract',
    extras: [{ kind: 'crate', side: 'other', leadMs: 1300 }],
  },
  /** Nothing but the sum: how big is your squad? */
  multiply: { difficulty: 2, gates: 'multiplyOrAdd', extras: [] },
  // From stage 3 on a crate asks for something: the better gate, or a fight.
  /** Too close to the gate to come back after breaking it. */
  crateAtLesser: { difficulty: 2, gates: 'twoAdds', extras: [{ kind: 'crate', side: 'other', leadMs: 420 }] },
  crateAtRed: { difficulty: 2, gates: 'addOrSubtract', extras: [{ kind: 'crate', side: 'other', leadMs: 420 }] },
  /** Raiders take the first shots meant for it. */
  crateBehindPack: {
    difficulty: 2,
    gates: 'twoAdds',
    extras: [
      { kind: 'crate', side: 'other', leadMs: 420, tough: 0.6 },
      { kind: 'pack', side: 'other', leadMs: 2600, size: 0.45 },
    ],
  },
  /** Raiders right behind it, and the gate is worth having too. */
  crateBeforePack: {
    difficulty: 2,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'crate', side: 'best', leadMs: 1300, tough: 0.75 },
      { kind: 'pack', side: 'best', leadMs: 600, size: 0.6 },
    ],
  },
  guardedAdd: {
    difficulty: 1,
    gates: 'twoAdds',
    extras: [{ kind: 'pack', side: 'best', leadMs: 700, size: 1 }],
  },
  guardedOverRed: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [{ kind: 'pack', side: 'best', leadMs: 700, size: 0.9 }],
  },
  headOn: {
    difficulty: 1,
    gates: 'addOrSubtract',
    extras: [{ kind: 'pack', side: 'middle', leadMs: 1500, size: 1.1 }],
  },
  pincer: {
    difficulty: 2,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'pack', side: 'best', leadMs: 1300, size: 0.65 },
      { kind: 'pack', side: 'other', leadMs: 1900, size: 0.55 },
    ],
  },
  bothRed: {
    difficulty: 2,
    gates: 'twoSubtracts',
    extras: [{ kind: 'pack', side: 'middle', leadMs: 1900, size: 0.6 }],
  },
  lesserEvil: {
    difficulty: 3,
    gates: 'divideOrSubtract',
    extras: [{ kind: 'pack', side: 'middle', leadMs: 2000, size: 0.45 }],
  },
  guardedMultiply: {
    difficulty: 2,
    gates: 'multiplyOrAdd',
    extras: [{ kind: 'pack', side: 'best', leadMs: 700, size: 1 }],
  },
  /** The swing: more raiders than most squads can shoot down in time. */
  ambush: {
    difficulty: 3,
    gates: 'twoAdds',
    extras: [
      { kind: 'pack', side: 'middle', leadMs: 1500, size: 1.4 },
      { kind: 'pack', side: 'other', leadMs: 600, size: 0.5 },
    ],
  },
  rammerAdds: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'rammer', leadMs: 1700 }] },
  rammerRed: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'rammer', leadMs: 1700 },
      { kind: 'pack', side: 'other', leadMs: 600, size: 0.5 },
    ],
  },
  finalMultiply: {
    difficulty: 4,
    gates: 'finalMultiply',
    extras: [{ kind: 'pack', side: 'best', leadMs: 750, size: 1 }],
  },

  // Stage 1's lessons.

  lessonChoice: { difficulty: 1, gates: 'lessonChoice', extras: [] },
  lessonCharge: { difficulty: 1, gates: 'lessonCharge', extras: [] },
  lessonCrate: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'crate', side: 'middle', leadMs: 1700 }] },
  lessonPack: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'pack', side: 'middle', leadMs: 1500, size: 0.8 }] },

  lessonMultiply: { difficulty: 1, gates: 'lessonMultiply', extras: [] },

  // One new thing at a time.

  twoWrecks: {
    difficulty: 1,
    gates: 'twoAdds',
    extras: [
      { kind: 'wreck', side: 'best', leadMs: 2300 },
      { kind: 'wreck', side: 'other', leadMs: 1200 },
    ],
  },
  mineRow: { difficulty: 1, gates: 'addOrSubtract', extras: [{ kind: 'mines', side: 'other', leadMs: 1500 }] },
  wideGap: { difficulty: 1, gates: 'multiplyOrAdd', extras: [{ kind: 'gap', side: 'middle', leadMs: 1500, room: 200 }] },
  tightGap: { difficulty: 2, gates: 'multiplyOrAdd', extras: [{ kind: 'gap', side: 'other', leadMs: 1700, room: 150 }] },
  shieldAlone: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'shieldTruck', side: 'middle', leadMs: 6200 }] },
  bomberAlone: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'bomber', side: 'middle', leadMs: 6200 }] },
  leapersAlone: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'pack', side: 'middle', leadMs: 1300, size: 0.8, variant: 'leaper' }] },
  chainAlone: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'chainPair', side: 'other', leadMs: 2000 }] },
  drumsAlone: {
    difficulty: 1,
    gates: 'twoAdds',
    extras: [
      { kind: 'drumTruck', side: 'middle', leadMs: 6600 },
      { kind: 'pack', side: 'best', leadMs: 900, size: 0.6 },
    ],
  },
  weaversAlone: { difficulty: 1, gates: 'twoAdds', extras: [{ kind: 'pack', side: 'middle', leadMs: 1300, size: 0.85, variant: 'weaver' }] },
  slidingAdds: { difficulty: 1, gates: 'twoAdds', slides: true, extras: [] },
  slidingRed: {
    difficulty: 2,
    gates: 'addOrSubtract',
    slides: true,
    extras: [{ kind: 'pack', side: 'middle', leadMs: 1800, size: 0.6 }],
  },

  // Two at once.

  wreckAndPack: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'wreck', side: 'best', leadMs: 2300 },
      { kind: 'pack', side: 'other', leadMs: 1000, size: 0.8 },
    ],
  },
  gapThenPack: {
    difficulty: 2,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'gap', side: 'best', leadMs: 2100, room: 185 },
      { kind: 'pack', side: 'best', leadMs: 700, size: 0.8 },
    ],
  },
  minesAndRammer: {
    difficulty: 2,
    gates: 'twoAdds',
    extras: [
      { kind: 'mines', side: 'best', leadMs: 700 },
      { kind: 'rammer', leadMs: 1900 },
    ],
  },
  shieldAndPack: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'shieldTruck', side: 'best', leadMs: 6000 },
      { kind: 'pack', side: 'other', leadMs: 1000, size: 0.8 },
    ],
  },
  shieldAndRammer: {
    difficulty: 3,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'shieldTruck', side: 'other', leadMs: 6400 },
      { kind: 'rammer', leadMs: 1700 },
    ],
  },
  bomberAndPack: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'bomber', side: 'best', leadMs: 6200 },
      { kind: 'pack', side: 'middle', leadMs: 1200, size: 0.9 },
    ],
  },
  bomberAndGap: {
    difficulty: 3,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'bomber', side: 'other', leadMs: 6400 },
      { kind: 'gap', side: 'middle', leadMs: 1500, room: 200 },
    ],
  },
  leapersOnBothSides: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'pack', side: 'best', leadMs: 900, size: 0.6, variant: 'leaper' },
      { kind: 'pack', side: 'other', leadMs: 1700, size: 0.6, variant: 'leaper' },
    ],
  },
  leapersAndMines: {
    difficulty: 3,
    gates: 'twoSubtracts',
    extras: [
      { kind: 'mines', side: 'middle', leadMs: 1200 },
      { kind: 'pack', side: 'middle', leadMs: 2200, size: 0.8, variant: 'leaper' },
    ],
  },
  chainAndPack: {
    difficulty: 2,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'chainPair', side: 'best', leadMs: 1900 },
      { kind: 'pack', side: 'best', leadMs: 500, size: 0.7 },
    ],
  },
  chainAndRammer: {
    difficulty: 3,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'chainPair', side: 'other', leadMs: 2100 },
      { kind: 'rammer', leadMs: 600 },
    ],
  },
  drumsAndLeapers: {
    difficulty: 3,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'drumTruck', side: 'other', leadMs: 6600 },
      { kind: 'pack', side: 'best', leadMs: 900, size: 0.7, variant: 'leaper' },
    ],
  },
  weaversAndWrecks: {
    difficulty: 3,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'wreck', side: 'middle', leadMs: 2000 },
      { kind: 'pack', side: 'best', leadMs: 900, size: 0.9, variant: 'weaver' },
    ],
  },
  slidingAmbush: {
    difficulty: 3,
    gates: 'multiplyOrAdd',
    slides: true,
    extras: [{ kind: 'pack', side: 'best', leadMs: 800, size: 0.9, variant: 'weaver' }],
  },

  // Three at once, for the last stages.

  siege: {
    difficulty: 4,
    gates: 'twoAdds',
    extras: [
      { kind: 'shieldTruck', side: 'middle', leadMs: 6600 },
      { kind: 'bomber', side: 'other', leadMs: 5200 },
      { kind: 'pack', side: 'best', leadMs: 800, size: 0.8 },
    ],
  },
  stampede: {
    difficulty: 4,
    gates: 'multiplyOrAdd',
    extras: [
      { kind: 'drumTruck', side: 'other', leadMs: 6800 },
      { kind: 'pack', side: 'middle', leadMs: 1700, size: 0.8, variant: 'weaver' },
      { kind: 'rammer', leadMs: 700 },
    ],
  },
  chainedIn: {
    difficulty: 4,
    gates: 'addOrSubtract',
    extras: [
      { kind: 'bomber', side: 'best', leadMs: 6600 },
      { kind: 'chainPair', side: 'best', leadMs: 2200 },
      { kind: 'pack', side: 'other', leadMs: 700, size: 0.7, variant: 'leaper' },
    ],
  },
} as const satisfies Record<string, Pattern>;

export type PatternId = keyof typeof PATTERNS;

export const ALL_PATTERN_IDS = Object.keys(PATTERNS) as readonly PatternId[];

export function getPattern(id: PatternId): Pattern {
  return PATTERNS[id];
}

export const EASY_CRATES: readonly PatternId[] = ['crateBesideGate', 'crateBeforeRed'];
export const HARD_CRATES: readonly PatternId[] = ['crateAtLesser', 'crateAtRed', 'crateBehindPack', 'crateBeforePack'];

/** Placed by hand or by the crate timer, so they never turn up in a deck. */
const NOT_DEALT: ReadonlySet<PatternId> = new Set([
  'opening',
  ...EASY_CRATES,
  ...HARD_CRATES,
  'finalMultiply',
  'lessonChoice',
  'lessonCharge',
  'lessonCrate',
  'lessonPack',
  'lessonMultiply',
]);

export function threatsIn({ slides, extras }: Pattern): readonly Threat[] {
  const threats = new Set<Threat>(slides === true ? ['slidingGates'] : []);
  for (const extra of extras) {
    if (extra.kind === 'pack') {
      if (extra.variant === 'leaper' || extra.variant === 'weaver') threats.add(extra.variant);
    } else if (extra.kind === 'wreck' || extra.kind === 'mines' || extra.kind === 'gap') threats.add('hazards');
    else if (extra.kind !== 'crate') threats.add(extra.kind);
  }
  return [...threats];
}

/** Every pattern of the given difficulties that holds nothing but these threats. */
export function deckOf(threats: readonly Threat[], easiest: number, hardest: number): PatternId[] {
  return ALL_PATTERN_IDS.filter((id) => {
    const pattern = getPattern(id);
    const fits = pattern.difficulty >= easiest && pattern.difficulty <= hardest;
    return fits && !NOT_DEALT.has(id) && threatsIn(pattern).every((threat) => threats.includes(threat));
  });
}
