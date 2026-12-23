import { INK, MAT, cast, group, limb, line, mirror, oval, path, rect, row, slab, solid, tyre } from '../style.mjs';

const { teal: TEAL, tealDark: DARK, white: WHITE, slate: SLATE, steel: STEEL } = MAT;

/** Dune buggy: a little tub hung between big wheels, with its driver and engine out in the open. */
const TUB = 'M-8 -53 Q0 -58 8 -53 L15 -28 Q23 -14 23 6 L18 34 Q0 40 -18 34 L-23 6 Q-23 -14 -15 -28 Z';

const driver = () =>
  oval(0, 11, 13, 9, SLATE[0], 2) +
  solid('M-9 4 Q-9 -8 0 -8 Q9 -8 9 4 Q8 11 0 11.5 Q-8 11 -9 4 Z', WHITE, 2, 'M3 -10 L12 -10 L12 14 L2 14 Q7 4 3 -10 Z', '', rect(-2.6, -10, 5.2, 24, 0, TEAL[0], 0) + rect(-10, -9, 20, 5, 0, SLATE[0], 0));

const body = () =>
  [
    // Long arms reach out to the wheels, with a spring on each.
    mirror(limb('M10 -40 L34 -35', STEEL[0], 4, 1.8) + limb('M14 -26 L34 -33', STEEL[0], 3, 1.6)),
    mirror(limb('M12 14 L34 27', STEEL[0], 4.5, 1.8) + limb('M12 34 L34 32', STEEL[0], 4.5, 1.8)),
    mirror(limb('M13 -22 L26 -36', WHITE[0], 5, 1.6) + line('M17 -28 L20 -24 M21 -33 L24 -29', INK, 1.6)),
    // Engine and two straight pipes hang off the back.
    slab(-13, 32, 26, 21, 4, SLATE, 2.4),
    row(3, (i) => rect(-9, 39 + i * 4, 18, 2, 1, INK, 0)),
    mirror(limb('M9 38 L17 44 L17 58', STEEL[0], 5, 1.8) + oval(17, 59, 2, 1.6, INK, 0)),
    solid(
      TUB, TEAL, 3,
      'M8 -60 L30 -60 L30 45 L12 45 Q20 10 8 -60 Z',
      'M-8 -53 L-3 -56 L-12 -26 Q-19 -10 -19 8 L-16 34 L-26 34 L-26 -10 Z',
      path('M-5 -60 L5 -60 L8 -20 L-8 -20 Z', WHITE[0], 0) + path('M1 -60 L5 -60 L8 -20 L1 -20 Z', WHITE[1], 0),
    ),
    path('M-12 -24 Q0 -30 12 -24', 'none', 1.8),
    // Open cockpit.
    path('M-14 -14 Q0 -20 14 -14 L16 14 Q0 24 -16 14 Z', MAT.glass[1], 2.4),
    driver(),
    // Cage over the driver's shoulders.
    mirror(limb('M13 -17 L18 6 L15 28', WHITE[0], 3.6, 1.8)),
    limb('M-17 23 L17 23', WHITE[0], 3.6, 1.8),
    mirror(oval(17, -39, 5.5, 5, SLATE[0], 1.8) + oval(17, -41, 3.6, 2.6, '#fffbe6', 1.2)),
    // Tall whip with a rag on it.
    limb('M-15 27 L-24 47', STEEL[1], 1.4, 1.2),
    path('M-24 47 L-35 44 L-32 50 L-37 55 L-24 53 Z', DARK[2], 1.6),
  ].join('');

/** Two short fat barrels that flare at the mouth. */
const gun = () =>
  mirror(
    path('M1 -4 L2 -20 L-0.5 -31 L15 -31 L12 -20 L12 -4 Z', STEEL[0], 2.2) +
      line('M3.6 -6 L4.4 -20 L4 -28', STEEL[2], 2) +
      oval(7.2, -31, 7.4, 3, SLATE[0], 2),
  ) +
  slab(-14, -7, 28, 17, 4, TEAL, 2.4) +
  rect(-9, 1, 18, 5, 1.5, WHITE[0], 1.4) +
  line('M-3 1.5 L-3 5.5 M3 1.5 L3 5.5', INK, 1.4);

export const skitter = {
  skitterBody: [84, 128, body()],
  skitterWheelFront: [22, 38, tyre(13, 27)],
  skitterWheelRear: [32, 50, tyre(22, 39)],
  skitterGun: [38, 54, group(0, 11, gun())],
  skitterShadow: [116, 132, cast('M-40 -50 L-27 -50 L-10 -58 L10 -58 L27 -50 L40 -50 L40 -20 L24 -14 L24 8 L46 10 L46 50 L18 54 L-18 54 L-46 50 L-46 10 L-24 8 L-24 -14 L-40 -20 Z', 1, 1)],
};
