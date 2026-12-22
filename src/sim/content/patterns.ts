/**
 * Hand-made moments. A pattern says what stands where around one gate pair; the director fills in
 * the numbers. `best` / `other` are the sides of the better and worse gate, mirrored at random.
 */
export type GatePairKind =
  | 'twoAdds'
  | 'addOrSubtract'
  | 'twoSubtracts'
  | 'multiplyOrAdd'
  | 'divideOrSubtract'
  | 'finalMultiply';

export type PatternSide = 'best' | 'other' | 'middle';

export type PatternExtra =
  /** `size` scales the mode's pack size for this moment; `leadMs` is how long before the gate. */
  | { readonly kind: 'pack'; readonly side: PatternSide; readonly leadMs: number; readonly size: number }
  | { readonly kind: 'crate'; readonly side: PatternSide; readonly leadMs: number }
  /** Marks the lane the car is in, `leadMs` before the gate. */
  | { readonly kind: 'rammer'; readonly leadMs: number };

export interface Pattern {
  readonly gates: GatePairKind;
  readonly extras: readonly PatternExtra[];
}

export const PATTERNS = {
  opening: { gates: 'twoAdds', extras: [] },
  /** Nothing in the way: put your shots into a gate. */
  charge: { gates: 'addOrSubtract', extras: [] },
  crateBesideGate: {
    gates: 'twoAdds',
    extras: [{ kind: 'crate', side: 'other', leadMs: 1300 }],
  },
  crateBeforeRed: {
    gates: 'addOrSubtract',
    extras: [{ kind: 'crate', side: 'other', leadMs: 1300 }],
  },
  guardedAdd: {
    gates: 'twoAdds',
    extras: [{ kind: 'pack', side: 'best', leadMs: 700, size: 1 }],
  },
  guardedOverRed: {
    gates: 'addOrSubtract',
    extras: [{ kind: 'pack', side: 'best', leadMs: 700, size: 0.9 }],
  },
  headOn: {
    gates: 'addOrSubtract',
    extras: [{ kind: 'pack', side: 'middle', leadMs: 1500, size: 1.1 }],
  },
  pincer: {
    gates: 'twoAdds',
    extras: [
      { kind: 'pack', side: 'best', leadMs: 1300, size: 0.65 },
      { kind: 'pack', side: 'other', leadMs: 1900, size: 0.55 },
    ],
  },
  bothRed: {
    gates: 'twoSubtracts',
    extras: [{ kind: 'pack', side: 'middle', leadMs: 1900, size: 0.6 }],
  },
  lesserEvil: {
    gates: 'divideOrSubtract',
    extras: [{ kind: 'pack', side: 'middle', leadMs: 2000, size: 0.45 }],
  },
  guardedMultiply: {
    gates: 'multiplyOrAdd',
    extras: [{ kind: 'pack', side: 'best', leadMs: 700, size: 1 }],
  },
  /** The swing: more raiders than most squads can shoot down in time. */
  ambush: {
    gates: 'twoAdds',
    extras: [
      { kind: 'pack', side: 'middle', leadMs: 1500, size: 1.4 },
      { kind: 'pack', side: 'other', leadMs: 600, size: 0.5 },
    ],
  },
  rammerAdds: { gates: 'twoAdds', extras: [{ kind: 'rammer', leadMs: 1700 }] },
  rammerRed: {
    gates: 'addOrSubtract',
    extras: [
      { kind: 'rammer', leadMs: 1700 },
      { kind: 'pack', side: 'other', leadMs: 600, size: 0.5 },
    ],
  },
  finalMultiply: {
    gates: 'finalMultiply',
    extras: [{ kind: 'pack', side: 'best', leadMs: 750, size: 1 }],
  },
} as const satisfies Record<string, Pattern>;

export type PatternId = keyof typeof PATTERNS;

export function getPattern(id: PatternId): Pattern {
  return PATTERNS[id];
}
