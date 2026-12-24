import { INK, MAT, group, limb, line, mirror, oval, path, rect, row, slab, solid, tyre } from '../style.mjs';
import { ALIVE, BURNT, cracks, holes } from './parts.mjs';

/** Twin Fangs: one low racer, twice. `paint` is the accent that tells them apart. */
const HULL = 'M-34 -70 Q0 -78 34 -70 L42 -44 Q42 -26 32 -8 L30 34 Q28 58 14 66 L-14 66 Q-28 58 -30 34 L-32 -8 Q-42 -26 -42 -44 Z';

const fang = (m, paint, wreck = '') =>
  [
    mirror(group(44, -46, tyre(20, 42)) + group(36, 26, tyre(14, 32))),
    // Four pipes under the tail wing.
    mirror(limb('M10 -72 L12 -84 M22 -70 L26 -82', m.metal[0], 6, 2) + oval(12, -85, 3, 2.4, INK, 0) + oval(26.4, -83, 3, 2.4, INK, 0)),
    solid(HULL, m.hull, 3.2, 'M12 -80 L50 -80 L50 70 L12 70 Q26 0 12 -80 Z', 'M-50 -72 L-30 -76 Q-38 -30 -26 0 L-22 60 L-36 60 L-50 -40 Z',
      // One wide stripe, and a zigzag bite over the bonnet.
      path('M-15 -80 L15 -80 L11 70 L-11 70 Z', paint[0], 0) + path('M5 -80 L15 -80 L11 70 L4 70 Z', paint[1], 0) +
        path('M-40 20 L-28 34 L-18 20 L-8 36 L0 20 L8 36 L18 20 L28 34 L40 20 L40 76 L-40 76 Z', paint[0], 2) + path('M10 32 L18 20 L28 34 L40 20 L40 76 L12 76 Z', paint[1], 0)),
    // Wing.
    solid('M-46 -70 L46 -70 L50 -56 L-50 -56 Z', m.dark, 2.8, 'M16 -74 L54 -74 L54 -50 L18 -50 Z', 'M-54 -72 L54 -72 L54 -67 L-54 -67 Z', mirror(rect(30, -72, 9, 18, 0, paint[0], 0))),
    slab(-14, -52, 28, 22, 4, m.dark, 2.4) + row(3, (i) => rect(-9, -44 + i * 5, 18, 2.4, 1, INK, 0)),
    // Low cabin.
    path('M-19 -24 Q0 -29 19 -24 L22 6 Q0 14 -22 6 Z', m.glass[0], 2.6),
    line('M-14 -4 L-15 4 M-8 -2 L-9 6', m.glass[2], 3, { opacity: 0.8 }),
    solid('M-15 -22 Q0 -25 15 -22 L16 -8 L-16 -8 Z', m.hull, 2.2, 'M5 -28 L20 -28 L20 -4 L5 -4 Z', '', path('M-8 -28 L8 -28 L8 -4 L-8 -4 Z', paint[0], 0)),
    // Angry lamps, and the two fangs that give them their name.
    mirror(path('M10 46 L25 40 L23 50 L13 53 Z', m.lamp, 2)),
    limb('M-23 60 L23 60', m.dark[0], 8, 2.4),
    mirror(solid('M9 58 L27 56 Q30 76 15 92 Q15 74 9 66 Z', m.bone, 2.8, 'M20 54 L34 54 L30 80 L15 94 Q24 74 20 54 Z')),
    // A gun over each front wheel.
    mirror(slab(27, -6, 13, 24, 3, m.dark, 2.4) + limb('M33.5 18 L33.5 40', m.metal[0], 5, 2) + rect(29.5, 38, 8, 7, 1.5, m.dark[0], 2)),
    wreck,
  ].join('');

export const fangs = {
  fangRed: [120, 196, fang(ALIVE, MAT.red)],
  fangBone: [120, 196, fang(ALIVE, MAT.bone)],
  fangWreck: [120, 196, fang(BURNT, BURNT.deck, holes([[2, -38, 24], [-10, 28, 15]]) + cracks('M30 -50 L20 -30 L30 -16 M-24 0 L-14 12 L-24 26'))],
};
