import { INK, MAT, cast, group, limb, line, mirror, oval, path, rect, row, slab, solid, tyre } from '../style.mjs';

const { teal: TEAL, white: WHITE, slate: SLATE, steel: STEEL, glass: GLASS } = MAT;

/** Record-breaker: a long needle with the driver right at the back and a fin behind the helmet. */
const NEEDLE = 'M0 -92 Q6 -90 9 -70 L14 -20 Q18 0 18 30 Q18 58 11 78 L-11 78 Q-18 58 -18 30 Q-18 0 -14 -20 L-9 -70 Q-6 -90 0 -92 Z';

const body = () =>
  [
    // Thin axles, open wheels.
    mirror(limb('M6 -52 L25 -48', STEEL[0], 3.4, 1.6) + limb('M9 -40 L25 -46', STEEL[0], 2.6, 1.4)),
    mirror(limb('M12 42 L30 50', STEEL[0], 4.5, 1.8) + limb('M10 62 L30 54', STEEL[0], 4.5, 1.8)),
    // Tail jet.
    path('M-9 74 L9 74 L11 86 L-11 86 Z', SLATE[0], 2.4) + oval(0, 86, 9, 3.4, INK, 0) + oval(0, 86, 5.5, 1.9, MAT.fire[2], 0),
    solid(
      NEEDLE, WHITE, 3,
      'M4 -96 L30 -96 L30 90 L8 90 Q14 30 4 -96 Z', '',
      // Teal flanks and nose, so the middle stays a white blade.
      path('M-30 -96 L30 -96 L30 -72 L-30 -72 Z', TEAL[0], 0) + path('M3 -96 L30 -96 L30 -72 L5 -72 Z', TEAL[1], 0) + path('M-9 -60 Q-9 0 -7 90 L-30 90 L-30 -60 Z', TEAL[0], 0) + path('M-13 -50 Q-15 30 -13 90 L-30 90 L-30 -50 Z', TEAL[2], 0) + path('M9 -60 Q9 0 7 90 L30 90 L30 -60 Z', TEAL[1], 0),
    ),
    path('M-9.5 -70 L9.5 -70', 'none', 1.8),
    // Side intakes.
    mirror(solid('M13 -8 L22 0 L22 28 L15 32 Z', SLATE, 2.2, 'M18 -8 L26 -8 L26 34 L18 34 Z') + line('M16 4 L20 6 M16 11 L20 13', SLATE[2], 1.8)),
    // Bubble canopy.
    path('M-8 24 Q-9 8 0 6 Q9 8 8 24 Q8 36 0 38 Q-8 36 -8 24 Z', GLASS[0], 2.4),
    oval(0, 24, 5, 6, WHITE[0], 1.6) + rect(-1.4, 18, 2.8, 11, 0, TEAL[0], 0),
    line('M-5 20 Q-5 11 -1 9.5', GLASS[2], 2.4),
    // Tail fin seen edge-on, with its two small wings.
    solid('M-24 66 L-4 58 L4 58 L24 66 L24 76 L-24 76 Z', TEAL, 2.4, 'M6 54 L30 54 L30 80 L6 80 Z', 'M-26 66 L-4 57 L-4 60 L-26 69 Z', rect(-19, 60, 6, 20, 0, WHITE[0], 0) + rect(13, 60, 6, 20, 0, WHITE[1], 0)),
    solid('M-2.6 38 L2.6 38 L3.6 82 L-3.6 82 Z', WHITE, 2, 'M0.6 36 L6 36 L6 84 L0.6 84 Z'),
  ].join('');

/** Two rails with charging coils between them, longer than the nose it lies on. */
const rail = () =>
  rect(-4.5, -58, 9, 66, 1, '#0e2028', 0) +
  line('M0 -56 L0 4', TEAL[2], 2.4) +
  mirror(limb('M4.6 -62 L4.6 10', STEEL[0], 3, 1.7) + line('M4 -60 L4 6', STEEL[2], 1.1)) +
  row(4, (i) => slab(-7.5, -48 + i * 14, 15, 6, 1.5, WHITE, 1.8)) +
  slab(-8.5, 6, 17, 22, 3.5, TEAL, 2.4) +
  rect(-4, 13, 8, 10, 1.5, WHITE[0], 1.4) +
  mirror(rect(2.6, -67, 4, 7, 1, SLATE[0], 1.6));

export const nomad = {
  nomadBody: [72, 188, body()],
  nomadWheelFront: [18, 34, tyre(9, 24)],
  nomadWheelRear: [24, 46, tyre(15, 36)],
  nomadRail: [26, 104, group(0, 19, rail())],
  nomadShadow: [92, 192, cast('M0 -92 L10 -66 L32 -62 L32 -34 L14 -32 L20 28 L40 32 L40 72 L14 84 L-14 84 L-40 72 L-40 32 L-20 28 L-14 -32 L-32 -34 L-32 -62 L-10 -66 Z', 1.02, 1.02)],
};
