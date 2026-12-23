import { INK, MAT, cast, group, limb, line, mirror, oval, path, rect, rivet, row, slab, solid, tyre } from '../style.mjs';

const { teal: TEAL, tealDark: DARK, white: WHITE, slate: SLATE, steel: STEEL, glass: GLASS } = MAT;

/** Armoured hauler: wide, square and heavy, with a plough of a bumper and a bed for the rocket pod. */
const CAB = 'M-38 -58 L-30 -70 L30 -70 L38 -58 L40 -16 L-40 -16 Z';
const BED = 'M-43 -18 L43 -18 L43 66 Q43 72 37 72 L-37 72 Q-43 72 -43 66 Z';

const body = () =>
  [
    rect(-34, 66, 68, 13, 4, SLATE[0], 2.6),
    rect(-34, 66, 68, 4, 2, SLATE[2], 0),
    mirror(rect(20, 70, 11, 6, 1.5, '#fff3d6', 1.4)),
    rect(-10, 69, 20, 8, 1, WHITE[0], 1.4),
    solid(BED, TEAL, 3, 'M26 -20 L46 -20 L46 80 L26 80 Z', 'M-46 -20 L-37 -20 L-37 80 L-46 80 Z'),
    // Load floor, with the armour wall standing round it.
    rect(-31, -8, 62, 70, 3, SLATE[1], 2.4),
    row(7, (i) => line(`M-29 ${2 + i * 9} L29 ${2 + i * 9}`, SLATE[0], 2)),
    // Skirts bolted over the wheels.
    mirror(slab(35, -10, 13, 34, 2.5, WHITE, 2.2) + slab(35, 28, 13, 38, 2.5, TEAL, 2.2) + row(2, (i) => rivet(41.5, -1 + i * 18)) + row(2, (i) => rivet(41.5, 38 + i * 20))),
    solid(CAB, TEAL, 3, 'M22 -74 L46 -74 L46 -10 L24 -10 Z', 'M-30 -72 L-22 -72 L-31 -56 L-33 -14 L-44 -14 L-42 -58 Z', rect(-9, -74, 18, 60, 0, WHITE[0], 0) + rect(2, -74, 7, 60, 0, WHITE[1], 0)),
    path('M-33 -48 L33 -48', 'none', 1.8),
    // Slit windscreen between two plates, roof hatch behind it.
    path('M-32 -44 Q0 -50 32 -44 L31 -33 Q0 -38 -31 -33 Z', GLASS[0], 2.4),
    line('M-27 -41 L-15 -43.5', GLASS[2], 3, { opacity: 0.8 }),
    mirror(slab(10, -47, 7, 15, 1.5, STEEL, 1.8)),
    oval(0, -24, 10, 6.5, SLATE[0], 2.2) + oval(0, -25.5, 6.5, 3.6, SLATE[2], 0),
    // Exhaust stacks either side of the cab.
    mirror(limb('M42 -44 L42 -24', STEEL[0], 6, 2) + oval(42, -45, 2.6, 2, INK, 0)),
    // Blunt armoured nose with white arrow stripes.
    solid(
      'M-46 -66 L-34 -79 L34 -79 L46 -66 L43 -57 L30 -68 L-30 -68 L-43 -57 Z', SLATE, 2.8, 'M20 -82 L50 -82 L50 -50 L24 -66 Z', 'M-34 -80 L34 -80 L34 -77 L-34 -77 Z',
      row(4, (i) => path(`M${-26 + i * 15} -80 l6 0 l-5 14 l-6 0 Z`, WHITE[0], 0)),
    ),
    mirror(rect(24, -64, 10, 6, 3, '#fffbe6', 1.8)),
  ].join('');

/** Six tubes in one box; the rockets' white noses show at the front. */
const pod = () =>
  row(3, (i) => group(-16 + i * 16, 0, path('M-5 -24 L-5 -30 Q0 -40 5 -30 L5 -24 Z', WHITE[0], 2) + path('M0 -35 Q3 -33 3.6 -29 L3.6 -25 L0 -25 Z', WHITE[1], 0))) +
  slab(-26, -26, 52, 46, 5, SLATE, 2.8) +
  row(3, (i) => rect(-21.5 + i * 16, -19, 11, 30, 5, SLATE[1], 1.8) + line(`M${-18.5 + i * 16} -15 L${-18.5 + i * 16} 5`, SLATE[2], 2.4)) +
  slab(-28, 4, 56, 9, 2, TEAL, 2.2) +
  mirror(rivet(23, 8.5, WHITE)) +
  rect(-11, 15, 22, 10, 3, STEEL[0], 2.2);

export const mule = {
  muleBody: [108, 168, body()],
  muleWheel: [28, 46, tyre(18, 34)],
  mulePod: [64, 72, group(0, 6, pod())],
  muleShadow: [120, 172, cast('M-48 -66 L-34 -80 L34 -80 L48 -66 L52 -20 L52 68 Q50 78 40 78 L-40 78 Q-50 78 -52 68 L-52 -20 Z', 1.04, 1.02)],
};
