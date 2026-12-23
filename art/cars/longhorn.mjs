import { INK, MAT, cast, group, inside, limb, line, mirror, path, rect, row, slab, solid, tyre } from '../style.mjs';

const { teal: TEAL, white: WHITE, slate: SLATE, steel: STEEL, glass: GLASS } = MAT;

/** Pickup with a gun on its back and a great pair of horns on its nose. */
const HULL = 'M-24 -60 Q0 -66 24 -60 Q33 -56 33 -44 L34 -8 L34 62 Q34 67 29 67 L-29 67 Q-34 67 -34 62 L-34 -8 L-33 -44 Q-33 -56 -24 -60 Z';
const HORN = 'M8 -66 Q26 -61 38 -66 Q49 -72 50 -89 Q60 -74 54 -62 Q47 -50 30 -50 Q17 -50 8 -55 Z';

const body = () =>
  [
    rect(-29, 62, 58, 11, 4, SLATE[0], 2.6),
    rect(-29, 62, 58, 4, 2, SLATE[2], 0),
    mirror(rect(16, 65, 11, 5, 1.5, '#fff3d6', 1.4)),
    solid(
      HULL, TEAL, 3,
      'M14 -70 L40 -70 L40 70 L22 70 L22 0 Q24 -30 14 -70 Z',
      'M-24 -62 L-16 -64 Q-28 -50 -27 -20 L-28 70 L-38 70 L-38 -50 Z',
      // Two broad white stripes over the bonnet.
      rect(-13, -70, 9, 60, 0, WHITE[0], 0) + rect(4, -70, 9, 60, 0, WHITE[1], 0),
    ),
    path('M-19 -58 Q-22 -40 -19 -26 M19 -58 Q22 -40 19 -26', 'none', 1.6),
    // Bed with the gun's round mount.
    rect(-26, 13, 52, 47, 3, SLATE[1], 2.4),
    row(4, (i) => line(`M-24 ${21 + i * 10} L24 ${21 + i * 10}`, SLATE[0], 2)),
    slab(13, 42, 11, 15, 2, WHITE, 1.8) + line('M15 47 L22 47 M15 52 L22 52', INK, 1.3),
    slab(-24, 42, 11, 15, 2, STEEL, 1.8),
    mirror(limb('M30 16 L30 58', STEEL[0], 3.4, 1.8)),
    // Cab.
    path('M-25 -24 Q0 -31 25 -24 L27 8 Q0 13 -27 8 Z', GLASS[0], 2.6),
    inside(path('M-25 -24 Q0 -31 25 -24 L27 8 Q0 13 -27 8 Z', '#000', 0), path('M-28 -30 L-12 -30 L-18 -10 L-30 -10 Z', GLASS[2], 0, { opacity: 0.75 })),
    solid('M-21 -13 Q0 -17 21 -13 L22 6 Q0 9 -22 6 Z', TEAL, 2.4, 'M12 -20 L26 -20 L26 12 L13 12 Z', 'M-24 -20 L-17 -20 L-17 12 L-26 12 Z', rect(-13, -20, 9, 30, 0, WHITE[0], 0) + rect(4, -20, 9, 30, 0, WHITE[1], 0)),
    mirror(limb('M29 -26 L37 -28', SLATE[0], 4, 1.6)),
    mirror(rect(15, -61, 12, 6, 3, '#fffbe6', 1.8)),
    limb('M-24 -67 L24 -67', STEEL[0], 5, 2),
    // The horns, bound to the bar with leather.
    mirror(solid(HORN, WHITE, 2.6, 'M10 -57 Q38 -50 54 -80 L62 -72 L56 -48 L8 -46 Z', '')),
    slab(-10, -70, 20, 17, 4, SLATE, 2.4),
    rect(-5, -64, 10, 7, 1.5, TEAL[0], 1.6),
  ].join('');

/** Six barrels in a ring. Each frame turns them a third of the way to the next barrel's place. */
const minigun = (frame) => {
  const barrels = [0, 1, 2, 3].map((i) => {
    const turn = ((i + frame / 3) / 3) * Math.PI - Math.PI / 6;
    const x = -Math.cos(turn) * 7.4;
    const front = Math.sin(turn);
    return front < 0.02 ? '' : limb(`M${x.toFixed(1)} -8 L${x.toFixed(1)} -58`, STEEL[0], 3.4, 1.4) + line(`M${(x - 0.8).toFixed(1)} -10 L${(x - 0.8).toFixed(1)} -56`, i === 1 ? '#ffffff' : STEEL[1], 1.2);
  });
  return (
    rect(-9.5, -56, 19, 50, 3, SLATE[1], 2) +
    barrels.join('') +
    slab(-11.5, -61, 23, 8, 2.5, SLATE, 2) +
    slab(-11.5, -34, 23, 7, 2.5, SLATE, 2) +
    // Gun shield and body, on the pivot in the bed.
    solid('M-25 -7 L-19 -13 L19 -13 L25 -7 L25 4 L-25 4 Z', TEAL, 2.6, 'M10 -16 L28 -16 L28 8 L10 8 Z', 'M-28 -14 L28 -14 L28 -10 L-28 -10 Z', rect(-4, -16, 8, 24, 0, WHITE[0], 0)) +
    slab(-12, 1, 24, 23, 4, SLATE, 2.6) +
    rect(-6, 8, 12, 9, 1.5, WHITE[0], 1.5) +
    // Ammunition belt from the drum.
    limb('M12 14 Q22 12 22 24', MAT.steel[2], 4, 1.6) +
    line('M14.5 11.5 L15.5 16 M19 13 L16.5 17 M23.5 18 L19.5 19.5', INK, 1.2)
  );
};

export const longhorn = {
  longhornBody: [128, 186, body()],
  longhornWheel: [26, 44, tyre(16, 33)],
  longhornGun0: [60, 104, group(0, 14, minigun(0))],
  longhornGun1: [60, 104, group(0, 14, minigun(1))],
  longhornGun2: [60, 104, group(0, 14, minigun(2))],
  longhornShadow: [132, 190, cast('M-30 -64 Q-50 -58 -57 -76 Q-52 -52 -34 -50 L-42 -44 L-42 66 L-30 73 L30 73 L42 66 L42 -44 L34 -50 Q52 -52 57 -76 Q50 -58 30 -64 Z', 1.04, 1.03)],
};
